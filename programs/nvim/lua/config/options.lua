-- Leader
vim.g.mapleader = " "
vim.g.maplocalleader = " "

-- Appearance
vim.g.background = "light"
vim.opt.number = true
vim.opt.relativenumber = true
vim.opt.signcolumn = "yes"
vim.opt.cursorline = true
vim.opt.termguicolors = true
vim.opt.cmdheight = 0
vim.opt.showtabline = 0

-- Indentation
vim.opt.expandtab = true
vim.opt.tabstop = 2
vim.opt.softtabstop = 2
vim.opt.shiftwidth = 2
vim.opt.smartindent = true

-- Files
vim.opt.swapfile = false
vim.opt.backup = false
vim.opt.undofile = true

-- Search
vim.opt.ignorecase = true
vim.opt.smartcase = true
vim.opt.hlsearch = true
vim.opt.incsearch = true

-- Splits
vim.opt.splitright = true
vim.opt.splitbelow = true

-- UX
vim.opt.mouse = "a"
vim.opt.clipboard = "unnamedplus"
vim.opt.scrolloff = 8
vim.opt.updatetime = 250
vim.opt.timeoutlen = 400

-- Better completion menu behavior for later
vim.opt.completeopt = { "menu", "menuone", "noselect" }

-- Keymaps
local map = vim.keymap.set

map("n", "<leader>h", "<cmd>nohlsearch<CR>", { desc = "Clear search highlight" })

map("n", "<leader>w", "<cmd>write<CR>", { desc = "Save file" })

map("n", "<leader>q", ":q<CR>", { desc = "Quit window" })
map("n", "<leader>Q", ":qa!<CR>", { desc = "Force quit window" })

map("n", "<leader>ls", "<cmd>Lazy sync<CR>", { desc = "Lazy sync" })

-- This flag will be used later by our formatting setup.
map("n", "<leader>W", function()
	vim.b.disable_autoformat_once = true
	vim.cmd.write()
end, { desc = "Save without formatting" })

local function copy_file_reference()
	local path = vim.fn.expand("%:p")

	if path == "" then
		vim.notify("No file path for current buffer", vim.log.levels.WARN)
		return
	end

	local start_line
	local end_line

	local mode = vim.fn.mode()

	if mode:match("[vV\22]") then
		local cursor_line = vim.fn.line(".")
		local visual_line = vim.fn.line("v")

		start_line = math.min(cursor_line, visual_line)
		end_line = math.max(cursor_line, visual_line)
	else
		start_line = vim.fn.line(".")
		end_line = start_line
	end

	local ref
	if start_line == end_line then
		ref = string.format("%s:%d", path, start_line)
	else
		ref = string.format("%s:%d-%d", path, start_line, end_line)
	end

	vim.fn.setreg("+", ref)
	vim.notify("Copied: " .. ref)
end

vim.keymap.set({ "n", "v" }, "<leader>y", copy_file_reference, {
	desc = "Copy file reference",
})
