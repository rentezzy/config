local M = {}

local helper = "tmux-navigator"

local terminal_control_keys = {
	h = "\008",
	j = "\010",
	k = "\011",
	l = "\012",
}

local rex_directions = {
	h = "left",
	j = "down",
	k = "up",
	l = "right",
}

local function in_tmux()
	return vim.env.TMUX ~= nil and vim.env.TMUX_PANE ~= nil
end

local function in_rex()
	return vim.env.REX_BLOCK ~= nil
end

local function call_tmux(direction)
	if not in_tmux() then
		return
	end

	local output = vim.fn.system({ helper, direction, vim.env.TMUX_PANE })

	if vim.v.shell_error ~= 0 then
		local message = output ~= "" and output or "tmux-navigator failed"
		vim.notify(message, vim.log.levels.WARN)
	end
end

-- rex panes don't always have rex on PATH, but they always set REX_BIN_DIR
local function rex_bin()
	return vim.env.REX_BIN_DIR and vim.fs.joinpath(vim.env.REX_BIN_DIR, "rex") or "rex"
end

local function call_rex(direction)
	vim.system({ rex_bin(), "focus", rex_directions[direction] }, { text = true }, function(result)
		if result.code == 0 then
			return
		end

		local message = result.stderr ~= "" and result.stderr or "rex focus failed"
		vim.schedule(function()
			vim.notify(message, vim.log.levels.WARN)
		end)
	end)
end

function M.navigate(vim_direction, tmux_direction)
	local before = vim.api.nvim_get_current_win()

	vim.cmd.wincmd(vim_direction)

	if vim.api.nvim_get_current_win() ~= before then
		return
	end

	-- tmux is the inner multiplexer when nvim runs in tmux inside rex
	if in_tmux() then
		call_tmux(tmux_direction)
		return
	end

	if in_rex() then
		call_rex(tmux_direction)
	end
end

local function send_terminal_control(direction)
	local job_id = vim.b.terminal_job_id
	local key = terminal_control_keys[direction]

	if job_id ~= nil and key ~= nil then
		vim.api.nvim_chan_send(job_id, key)
	end
end

function M.terminal_navigate(vim_direction, tmux_direction)
	if vim.bo.filetype == "fzf" then
		send_terminal_control(tmux_direction)
		return
	end

	vim.cmd.stopinsert()
	M.navigate(vim_direction, tmux_direction)

	if vim.bo.buftype == "terminal" then
		vim.cmd.startinsert()
	end
end

local function map_normal(lhs, vim_direction, tmux_direction, desc)
	vim.keymap.set("n", lhs, function()
		M.navigate(vim_direction, tmux_direction)
	end, {
		desc = desc,
		silent = true,
	})
end

local function map_terminal(lhs, vim_direction, tmux_direction, desc)
	vim.keymap.set("t", lhs, function()
		M.terminal_navigate(vim_direction, tmux_direction)
	end, {
		desc = desc,
		silent = true,
	})
end

map_normal("<C-h>", "h", "h", "Navigate left")
map_normal("<C-j>", "j", "j", "Navigate down")
map_normal("<C-k>", "k", "k", "Navigate up")
map_normal("<C-l>", "l", "l", "Navigate right")

map_terminal("<C-h>", "h", "h", "Navigate left")
map_terminal("<C-j>", "j", "j", "Navigate down")
map_terminal("<C-k>", "k", "k", "Navigate up")
map_terminal("<C-l>", "l", "l", "Navigate right")

return M
