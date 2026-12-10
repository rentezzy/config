local function git(args)
	vim.cmd("Git " .. args)
end

local function git_commit_message()
	vim.ui.input({ prompt = "Commit message: " }, function(msg)
		if not msg or msg == "" then
			return
		end

		vim.cmd("Git commit -m " .. vim.fn.shellescape(msg))
		vim.cmd("DiffviewRefresh")
	end)
end

return {
	{
		"lewis6991/gitsigns.nvim",
		event = { "BufReadPre", "BufNewFile" },
		opts = {
			on_attach = function(bufnr)
				local gs = require("gitsigns")

				local function map(lhs, rhs, desc)
					vim.keymap.set("n", lhs, rhs, {
						buffer = bufnr,
						desc = desc,
					})
				end

				map("]h", function()
					gs.nav_hunk("next")
				end, "Next git hunk")

				map("[h", function()
					gs.nav_hunk("prev")
				end, "Previous git hunk")

				map("<leader>gp", gs.preview_hunk, "Preview git hunk")

				map("<leader>gb", function()
					gs.blame_line({ full = true })
				end, "Git blame line")
			end,
		},
	},

	{
		"tpope/vim-fugitive",
		cmd = "Git",
	},

	{
		"sindrets/diffview.nvim",
		dependencies = {
			"nvim-lua/plenary.nvim",
		},
		keys = {
			{
				"<leader>gs",
				"<cmd>DiffviewOpen<CR>",
				desc = "Git status/diff",
			},
			{
				"<leader>gD",
				":DiffviewOpen ",
				desc = "Git diff with args",
			},
			{
				"<leader>gh",
				"<cmd>DiffviewFileHistory %<CR>",
				desc = "Git file history",
			},
			{
				"<leader>gH",
				"<cmd>DiffviewFileHistory<CR>",
				desc = "Git branch history",
			},
			{
				"<leader>gq",
				"<cmd>DiffviewClose<CR>",
				desc = "Close git view",
			},
		},
		opts = function()
			local actions = require("diffview.actions")

			return {
				-- enhanced_diff_hl = true,

				default_args = {
					DiffviewOpen = { "--imply-local" },
				},

				keymaps = {
					file_panel = {
						{
							"n",
							"cc",
							git_commit_message,
							{ desc = "Commit with message" },
						},
						{
							"n",
							"P",
							function()
								git("push")
								vim.cmd.DiffviewRefresh()
							end,
							{ desc = "Push" },
						},
						{
							"n",
							"p",
							function()
								git({ "pull", "--rebase" })
								vim.cmd.DiffviewRefresh()
							end,
							{ desc = "Pull rebase" },
						},
						{
							"n",
							"cb",
							":Git checkout -b ",
							{ desc = "Checkout new branch" },
						},
						{
							"n",
							"co",
							":Git checkout ",
							{ desc = "Checkout branch" },
						},
						{
							"n",
							"st",
							":Git stash push -m ",
							{ desc = "Stash with message" },
						},
						{
							"n",
							"sp",
							function()
								git("stash pop")
								vim.cmd.DiffviewRefresh()
							end,
							{ desc = "Stash pop" },
						},
						{
							"n",
							"rb",
							":Git rebase ",
							{ desc = "Rebase onto" },
						},
						{
							"n",
							"mg",
							":Git merge ",
							{ desc = "Merge branch" },
						},
					},

					view = {
						{
							"n",
							"<leader>e",
							actions.focus_files,
							{ desc = "Focus file panel" },
						},
					},
				},
			}
		end,
	},
}
