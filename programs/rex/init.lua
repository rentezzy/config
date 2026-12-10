-- switch tabs (rex windows) with cmd+option+arrows instead of ctrl+tab
rex.bind("cmd+alt+left", "client.tab.previous")
rex.bind("cmd+alt+right", "client.tab.next")
rex.unbind("ctrl+tab")
rex.unbind("ctrl+shift+tab")

-- move the focused pane with ctrl+shift+hjkl
rex.bind("ctrl+shift+h", "pane.move.left")
rex.bind("ctrl+shift+j", "pane.move.down")
rex.bind("ctrl+shift+k", "pane.move.up")
rex.bind("ctrl+shift+l", "pane.move.right")

-- ctrl+hjkl moves focus between panes. nvim panes get the keys and call
-- "rex focus" themselves when they reach the edge of their own splits.
local terminal = "com.superlogical.terminal"

local function focused_block()
  local view = rex.session.view{}
  if view == nil then
    return nil
  end

  for _, window in ipairs(view.windows or {}) do
    if window.window_id == view.active_window_id then
      return window.focused_block_id
    end
  end
end

local function runs_nvim(block_id)
  local process = rex.block.call(terminal, "process", { block_id = block_id })
  return process ~= nil and process.foreground ~= nil and process.foreground.name == "nvim"
end

for key, direction in pairs({ h = "left", j = "down", k = "up", l = "right" }) do
  rex.bind("ctrl+" .. key, function(ctx)
    if runs_nvim(ctx.block_id or focused_block()) then
      return false
    end

    rex.session.focus_direction{ direction = direction }
    return true
  end)
end
