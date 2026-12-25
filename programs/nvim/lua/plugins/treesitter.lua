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
	"markdown",
	"markdown_inline",
	"bash",
	"regex",
	"blood",
}

return {
	{
		"nvim-treesitter/nvim-treesitter",
		lazy = false,
		build = ":TSUpdate",
		config = function()
			vim.api.nvim_create_autocmd("User", {
				pattern = "TSUpdate",
				callback = function()
					require("nvim-treesitter.parsers").blood = {
						install_info = {
							url = "https://github.com/anomalyco/tree-sitter-blood",
						},
					}
				end,
			})

			require("nvim-treesitter").setup()

			require("nvim-treesitter").install(parsers)

			vim.api.nvim_create_autocmd("FileType", {
				callback = function(args)
					local ok = pcall(vim.treesitter.start, args.buf)

					if ok then
						if vim.bo[args.buf].filetype == "blood" then
							local win = vim.fn.bufwinid(args.buf)
							if win ~= -1 then
								vim.wo[win][0].foldmethod = "expr"
								vim.wo[win][0].foldexpr = "v:lua.vim.treesitter.foldexpr()"
								vim.wo[win][0].foldlevel = 99
							end
						else
							vim.bo[args.buf].indentexpr = "v:lua.require'nvim-treesitter'.indentexpr()"
						end
					end
				end,
			})
		end,
	},
}
