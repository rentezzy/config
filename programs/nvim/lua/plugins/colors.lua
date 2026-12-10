function SetTheme(color)
	color = color or "monokai-pro"
	vim.cmd.colorscheme(color)

	vim.api.nvim_set_hl(0, "Normal", { bg = "none" })
	vim.api.nvim_set_hl(0, "NormalNC", { bg = "none" })
	vim.api.nvim_set_hl(0, "NormalFloat", { bg = "none" })
	-- vim.api.nvim_set_hl(0, "NormalFloat", { bg = "#2D2A2E" })
	vim.api.nvim_set_hl(0, "FloatBorder", { fg = "#939293", bg = "#2D2A2E" })

	vim.api.nvim_set_hl(0, "DiffAdd", { bg = "#063316" })
	vim.api.nvim_set_hl(0, "DiffDelete", { bg = "#3b0f0f" })
	vim.api.nvim_set_hl(0, "DiffChange", { bg = "#063316" })
	vim.api.nvim_set_hl(0, "DiffText", { bg = "#105c16" })
end

return {
	{
		"loctvl842/monokai-pro.nvim",
		lazy = false,
		priority = 1000,
		config = function()
			vim.api.nvim_create_user_command("SetTheme", function(opts)
				SetTheme(opts.args ~= "" and opts.args or nil)
			end, { nargs = "?", complete = "color" })

			require("monokai-pro").setup({
				transparent_background = false,
				background_clear = {
					"telescope",
				},
			})
			SetTheme("monokai-pro")
		end,
	},
}
