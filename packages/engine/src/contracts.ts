export interface Token {
  role?: string | undefined;
  kind: "color" | "length";
  value: string;
}

export interface Expectation {
  selector: string;
  property: string;
  token: string;
}

export interface CssAnalysis {
  fileName: string;
  source: string;
  tokens: Readonly<Record<string, Token>>;
  expectations: readonly Expectation[];
}

export interface Location {
  fileName: string;
  line: number;
  column: number;
}

export interface Evidence extends Expectation {
  context?: string[] | undefined;
  location: Location;
  observed: string;
  expected: string;
}

export interface VisibleFinding extends Evidence {
  observedValue?: string | undefined;
  observedToken?: string | undefined;
  observedRole?: string | undefined;
  expectedRole?: string | undefined;
  ruleId: "visible-drift";
}

export interface SemanticEvidence extends Evidence {
  observedToken: string;
  observedValue: string;
  observedRole: string;
  expectedRole: string;
}

export interface InvisibleFinding extends SemanticEvidence {
  ruleId: "invisible-drift";
  equalValues: true;
}

export type Finding = VisibleFinding | InvisibleFinding;

export type Diagnostic =
  | { reason: "unknown-reference" | "missing-role" | "incompatible-kind"; evidence: Evidence; observedToken: string }
  | { reason: "invalid-css"; location: Location; message: string }
  | { reason: "missing-token" | "no-declaration" | "conflicting-expectations"; expectation: Expectation }
  | { reason: "unsupported-value" | "incomparable-units"; evidence: Evidence };

export interface Report {
  findings: Finding[];
  diagnostics: Diagnostic[];
  matched: number;
}
