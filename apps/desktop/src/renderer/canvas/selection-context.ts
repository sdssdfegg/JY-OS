/** B0 shared read-only canvas selection bridge: CanvasPage writes, AgentPopover reads. */
import * as React from 'react';
import type { AgentContext } from '../contract/contracts';

export const EMPTY_AGENT_CONTEXT: AgentContext = {};
export const CanvasSelectionContext = React.createContext<{
  context: AgentContext;
  setContext: (ctx: AgentContext) => void;
}>({ context: EMPTY_AGENT_CONTEXT, setContext: () => {} });
