export type EnvValueType = 'string' | 'number' | 'boolean' | 'url';

export interface EnvExampleVariable {
  /** Environment variable name (e.g. "PORT", "DATABASE_URL") */
  key: string;
  /** Default value from .env.example if non-empty, otherwise undefined */
  defaultValue?: string;
  /** Human-readable comment text extracted from leading # comments */
  comment?: string;
  /** Raw comment lines immediately preceding this variable */
  rawComments: string[];
  /** Whether this variable is required (empty without @optional, or explicitly @required) */
  required: boolean;
  /** Whether terminal input should be masked (@secret) */
  secret: boolean;
  /** Optional stub value for quick local dev (@stub=<value>) */
  stub?: string;
  /** Optional type validation (@type=number|boolean|url|string) */
  type?: EnvValueType;
  /** Optional section header from preceding # --- Section --- comment */
  section?: string;
  /** 1-based line number in .env.example */
  line: number;
}
