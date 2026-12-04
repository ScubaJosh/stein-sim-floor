--[[
Stein Sim Floor: refresh every Stein browser source at once.

Install once: OBS > Tools > Scripts > + > pick this file (tools\stein-refresh-all.lua).
Then either:
  - click "Refresh all Stein sources" in the Scripts window, or
  - set a hotkey: OBS > Settings > Hotkeys > "Stein: refresh all sources".

It presses each browser source's own "Refresh cache of current page" button, for every browser
source whose URL or file contains "stein-sim-floor". Other browser sources are left alone.
]]

obs = obslua
local hotkey_id = obs.OBS_INVALID_HOTKEY_ID
local MATCH = "stein%-sim%-floor"

local function is_stein(source)
  local s = obs.obs_source_get_settings(source)
  local url = obs.obs_data_get_string(s, "url") or ""
  local file = obs.obs_data_get_string(s, "local_file") or ""
  obs.obs_data_release(s)
  return url:lower():find(MATCH) ~= nil or file:lower():find(MATCH) ~= nil
end

local function refresh_all()
  local count = 0
  local sources = obs.obs_enum_sources()
  if sources ~= nil then
    for _, source in ipairs(sources) do
      if obs.obs_source_get_unversioned_id(source) == "browser_source" and is_stein(source) then
        local props = obs.obs_source_properties(source)
        local button = obs.obs_properties_get(props, "refreshnocache")
        if button ~= nil then
          obs.obs_property_button_clicked(button, source)
          count = count + 1
        end
        obs.obs_properties_destroy(props)
      end
    end
    obs.source_list_release(sources)
  end
  obs.script_log(obs.LOG_INFO, "[stein-floor] refreshed " .. count .. " Stein sources")
end

function script_description()
  return "<b>Stein Sim Floor</b><br>Refreshes every Stein browser source (clears its cache) in one go. " ..
         "Use it after updating the files. A hotkey is under Settings > Hotkeys: \"Stein: refresh all sources\"."
end

function script_properties()
  local props = obs.obs_properties_create()
  obs.obs_properties_add_button(props, "stein_refresh", "Refresh all Stein sources", function() refresh_all(); return false end)
  return props
end

function script_load(settings)
  hotkey_id = obs.obs_hotkey_register_frontend("stein_refresh_all", "Stein: refresh all sources",
    function(pressed) if pressed then refresh_all() end end)
  local saved = obs.obs_data_get_array(settings, "stein_refresh_all")
  obs.obs_hotkey_load(hotkey_id, saved)
  obs.obs_data_array_release(saved)
end

function script_save(settings)
  local saved = obs.obs_hotkey_save(hotkey_id)
  obs.obs_data_set_array(settings, "stein_refresh_all", saved)
  obs.obs_data_array_release(saved)
end
