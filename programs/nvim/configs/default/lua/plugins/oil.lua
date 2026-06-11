return {
    {
        "stevearc/oil.nvim",
        lazy = false,
        keys = {
            {
                "-",
                "<cmd>Oil<CR>",
                desc = "Open parent directory",
            },
            {
                "<leader>e",
                "<cmd>Oil --float<CR>",
                desc = "Open file explorer",
            },
        },
        opts = {
            default_file_explorer = true,

            columns = {
                "icon",
            },

            view_options = {
                show_hidden = false,
            },

            float = {
                border = "single",
            },

            confirmation = {
                border = "single",
            }
        },
    },
}
