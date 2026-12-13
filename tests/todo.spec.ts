import { vi, beforeEach, afterEach, describe, it, expect } from "vitest"

const mockFetch = vi.fn()
vi.stubGlobal("fetch", mockFetch)

vi.mock("../src/lib/credentials.ts", () => ({
	getBrowserCredentials: vi.fn().mockResolvedValue({
		browserToken: "xoxc-test-token",
		browserCookie: "test-cookie",
		workspace: "test-ws",
	}),
}))

const mockPrintOutput = vi.fn()
vi.mock("../src/lib/output.ts", () => ({
	printOutput: (...args: unknown[]) => mockPrintOutput(...args),
	getOutputFormat: () => "json",
}))

function respond(data: Record<string, unknown>) {
	mockFetch.mockResolvedValueOnce({ json: () => Promise.resolve(data) })
}
const method = (i: number) => String(mockFetch.mock.calls[i][0]).split("/api/")[1]
const params = (i: number) => new URLSearchParams(mockFetch.mock.calls[i][1].body)

beforeEach(() => {
	vi.clearAllMocks()
	vi.spyOn(console, "log").mockImplementation(() => {})
	vi.spyOn(console, "error").mockImplementation(() => {})
})
afterEach(() => vi.restoreAllMocks())

async function sub(name: string) {
	const { todoCommand } = await import("../src/platforms/slack/todo/index.ts")
	return (todoCommand as any).subCommands[name]
}
async function run(name: string, args: Record<string, unknown>) {
	await (await sub(name)).run({ args: { workspace: "test-ws", ...args } })
}
async function laterRun(name: string, args: Record<string, unknown>) {
	const { laterCommand } = await import("../src/platforms/slack/later/index.ts")
	await (laterCommand as any).subCommands[name].run({ args: { workspace: "test-ws", ...args } })
}
async function expectExit(fn: () => Promise<void>, message: string) {
	const exit = vi.spyOn(process, "exit").mockImplementation(() => { throw new Error("exit") })
	await expect(fn()).rejects.toThrow("exit")
	expect(console.error).toHaveBeenCalledWith(expect.stringContaining(message))
	expect(mockFetch).not.toHaveBeenCalled()
	exit.mockRestore()
}

const msg = { "item-id": "C001", ts: "111.222" }

describe("todo list", () => {
	it("uses the todo filter", async () => {
		respond({ ok: true, saved_items: [{ item_id: "C001", item_type: "message", ts: "1.2", state: "in_progress", todo_state: "to_do", date_created: 1 }] })
		await run("list", {})
		expect(method(0)).toBe("saved.list")
		expect(params(0).get("filter")).toBe("todo")
		expect(mockPrintOutput).toHaveBeenCalledWith([expect.objectContaining({ todo_state: "to_do" })], "json", expect.anything())
	})

	it("uses the completed filter with --completed", async () => {
		respond({ ok: true, saved_items: [] })
		await run("list", { completed: true })
		expect(params(0).get("filter")).toBe("completed")
	})
})

describe("todo add", () => {
	it("saves a new message straight to To-do in one call", async () => {
		respond({ ok: true, item: { state: "in_progress", todo_state: "to_do" } })
		await run("add", msg)
		expect(mockFetch).toHaveBeenCalledTimes(1)
		expect(method(0)).toBe("saved.add")
		expect(params(0).get("todo_state")).toBe("to_do")
		expect(console.log).toHaveBeenCalledWith(expect.stringContaining("Added to To-do"))
	})

	it("converts a message already in Later (saved.add keeps todo_state=saved)", async () => {
		respond({ ok: true, item: { state: "in_progress", todo_state: "saved" } })
		respond({ ok: true, item: { state: "in_progress", todo_state: "to_do" } })
		await run("add", msg)
		expect(method(1)).toBe("saved.update")
		expect(params(1).get("todo_state")).toBe("to_do")
		expect(params(1).get("item_id")).toBe("C001")
		expect(console.log).toHaveBeenCalledWith(expect.stringContaining("todo_state: to_do"))
	})
})

describe("todo complete / reopen", () => {
	it("complete sends mark=completed and todo_state=completed", async () => {
		respond({ ok: true, item: { state: "completed", todo_state: "completed" } })
		await run("complete", msg)
		expect(method(0)).toBe("saved.update")
		expect(params(0).get("mark")).toBe("completed")
		expect(params(0).get("todo_state")).toBe("completed")
	})

	it("reopen sends mark=uncompleted without todo_state", async () => {
		respond({ ok: true, item: { state: "in_progress", todo_state: "to_do" } })
		await run("reopen", msg)
		expect(params(0).get("mark")).toBe("uncompleted")
		expect(params(0).has("todo_state")).toBe(false)
	})
})

describe("move between Later and To-do", () => {
	it("todo move-to-later moves one message with todo_state=saved", async () => {
		respond({ ok: true, item: { state: "in_progress", todo_state: "saved" } })
		await run("move-to-later", msg)
		expect(method(0)).toBe("saved.update")
		expect(params(0).get("todo_state")).toBe("saved")
		expect(console.log).toHaveBeenCalledWith(expect.stringContaining("Moved to Later"))
	})

	it("later move-to-todo moves one message with todo_state=to_do", async () => {
		respond({ ok: true, item: { state: "in_progress", todo_state: "to_do" } })
		await laterRun("move-to-todo", msg)
		expect(params(0).get("todo_state")).toBe("to_do")
	})

	it("later move-to-todo --all calls saved.bulkUpdate direction=to_todo", async () => {
		respond({ ok: true })
		await laterRun("move-to-todo", { all: true })
		expect(method(0)).toBe("saved.bulkUpdate")
		expect(params(0).get("direction")).toBe("to_todo")
		expect(params(0).get("timestamp")).toBe("0")
		expect(console.log).toHaveBeenCalledWith(expect.stringContaining("Moved all Later items to To-do"))
	})

	it("todo move-to-later --all calls saved.bulkUpdate direction=to_saved", async () => {
		respond({ ok: true })
		await run("move-to-later", { all: true })
		expect(params(0).get("direction")).toBe("to_saved")
	})

	it("rejects --all combined with a message", async () => {
		await expectExit(() => laterRun("move-to-todo", { all: true, ...msg }), "cannot be combined")
	})

	it("rejects a move with neither --all nor a message", async () => {
		await expectExit(() => run("move-to-later", {}), "--item-id and --ts are required")
	})
})

describe("todo command tree", () => {
	it("exposes the planned subcommands", async () => {
		const { todoCommand } = await import("../src/platforms/slack/todo/index.ts")
		expect(Object.keys((todoCommand as any).subCommands)).toEqual(["list", "add", "complete", "reopen", "move-to-later", "update", "remove"])
		const { laterCommand } = await import("../src/platforms/slack/later/index.ts")
		expect(Object.keys((laterCommand as any).subCommands)).toEqual(["list", "add", "move-to-todo", "update", "remove"])
	})
})
