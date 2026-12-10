local function pretty_filename()
	local name = vim.api.nvim_buf_get_name(0)

	if name:match("^diffview://") or name:match("^oil://") then
		return ""
	end

	return vim.fn.expand("%:.")
end

return {
	{
		"nvim-lualine/lualine.nvim",
		event = "VeryLazy",
		dependencies = {
			"nvim-tree/nvim-web-devicons",
		},
		opts = {
			options = {
				theme = "auto",
				globalstatus = true,
				component_separators = "",
				section_separators = "",
			},
			sections = {
				lualine_a = { "mode" },
				lualine_b = {
					{
						"branch",
						fmt = function(branch)
							if branch == "" then
								return vim.fn.system("git branch --show-current"):gsub("\n", "")
							end

							return branch
						end,
					},
				},
				lualine_c = {
					pretty_filename,
				},
				lualine_x = { "searchcount", "diagnostics", "diff" },
				lualine_y = { "filetype" },
				lualine_z = { "location" },
			},
		},
	},
}
