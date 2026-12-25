export interface Token {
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
  location: Location;
  observed: string;
  expected: string;
}

export interface Finding extends Evidence {
  ruleId: "visible-drift";
}

export type Diagnostic =
  | { reason: "invalid-css"; location: Location; message: string }
  | { reason: "missing-token" | "no-declaration" | "conflicting-expectations"; expectation: Expectation }
  | { reason: "unsupported-value" | "incomparable-units"; evidence: Evidence };

export interface Report {
  findings: Finding[];
  diagnostics: Diagnostic[];
  matched: number;
}
