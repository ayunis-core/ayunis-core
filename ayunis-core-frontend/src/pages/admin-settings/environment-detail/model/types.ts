export interface EnvironmentFormFields {
  name: string;
  description: string;
  instructions: string;
  organization: boolean;
  teamIds: string[];
  confirmFileChanges: boolean;
  confirmCommands: boolean;
  /** Includes tools the environment no longer offers, so their setting stays. */
  confirmedPluginTools: string[];
}
