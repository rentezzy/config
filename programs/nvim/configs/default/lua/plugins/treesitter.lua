local parsers = {
	"typescript",
	"tsx",
	"javascript",
	"jsdoc",
	"html",
	"css",
	"scss",
	"json",
	"yaml",
	"toml",
	"lua",
	"luadoc",
	"vim",
	"vimdoc",
	"nix",
	"markdown",
	"markdown_inline",
	"bash",
	"regex",
}

return {
	{
		"nvim-treesitter/nvim-treesitter",
		lazy = false,
		build = ":TSUpdate",
		config = function()
			require("nvim-treesitter").setup()

			require("nvim-treesitter").install(parsers)

			vim.api.nvim_create_autocmd("FileType", {
				callback = function(args)
					local ok = pcall(vim.treesitter.start, args.buf)

					if ok then
						vim.bo[args.buf].indentexpr = "v:lua.require'nvim-treesitter'.indentexpr()"
					end
				end,
			})
		end,
	},
}
