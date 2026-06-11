return {
	{
		"nvim-telescope/telescope.nvim",
		dependencies = {
			"nvim-lua/plenary.nvim",
		},
		cmd = "Telescope",
		lazy = false,
		keys = {
			{ "<leader>ff", "<cmd>Telescope find_files<CR>", desc = "Find files" },
			{
				"<leader>ffh",
				function()
					require("telescope.builtin").find_files({
						hidden = true,
						no_ignore = true,
						file_ignore_patterns = {
							"^%.git/",
							"node_modules/",
						},
					})
				end,
				desc = "Find files including ignored/hidden",
			},
			{ "<leader>fg", "<cmd>Telescope live_grep<CR>", desc = "Live grep" },
			{ "<leader>fb", "<cmd>Telescope buffers<CR>", desc = "Find buffers" },
			{ "<leader>fh", "<cmd>Telescope help_tags<CR>", desc = "Help tags" },
			{ "<leader>fk", "<cmd>Telescope keymaps<CR>", desc = "Find keymaps" },
			{ "<leader>fc", "<cmd>Telescope commands<CR>", desc = "Find commands" },
		},
		opts = {
			defaults = {
				path_display = { "smart" },
			},
			pickers = {
				buffers = {
					sort_mru = true,
					ignore_current_buffer = true,
				},
			},
		},
	},
}
