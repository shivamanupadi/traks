import { EXAMPLE_API_URL } from './config';

/** Every tool an instance's MCP server offers. */
export const MCP_TOOLS = [
  'list_sites',
  'get_tracking_snippet',
  'get_stats',
  'get_paths',
  'get_attribution',
  'get_custom_events',
  'get_event_props',
  'get_bot_stats',
  'get_webmcp_stats',
  'list_goals',
  'get_goal_stats',
  'create_goal',
  'update_goal',
  'delete_goal',
  'list_funnels',
  'get_funnel_stats',
  'create_funnel',
  'update_funnel',
  'delete_funnel',
];

export const MCP_COMMAND = `claude mcp add --transport http traks \\
  ${EXAMPLE_API_URL}/api/mcp \\
  --header "Authorization: Bearer traks_pat_..."`;
