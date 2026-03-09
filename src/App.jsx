import { useState, useEffect, useRef } from "react";

const SECTIONS = [
  { id: "intro", label: "Introduction", icon: "◈", level: 0 },
  { id: "concepts", label: "Core Concepts", icon: "◉", level: 0 },
  { id: "state", label: "State & Schema", icon: "⬡", level: 1 },
  { id: "nodes", label: "Nodes", icon: "⬡", level: 1 },
  { id: "edges", label: "Edges & Routing", icon: "⬡", level: 1 },
  { id: "actors", label: "Actors & Roles", icon: "◉", level: 0 },
  { id: "single-agent", label: "Single AI Agent", icon: "◉", level: 0 },
  { id: "tools", label: "Tools Deep Dive", icon: "◉", level: 0 },
  { id: "tools-per-agent", label: "Tools Per Agent", icon: "⬡", level: 1 },
  { id: "cross-agent-tools", label: "Cross-Agent Tools", icon: "⬡", level: 1 },
  { id: "multi-agent", label: "Multi-Agent Systems", icon: "◉", level: 0 },
  { id: "agent-comms", label: "Agent Communication", icon: "⬡", level: 1 },
  { id: "supervisor", label: "Supervisor Pattern", icon: "⬡", level: 1 },
  { id: "swarm", label: "Agent Swarm", icon: "⬡", level: 1 },
  { id: "hitl", label: "Human-in-the-Loop", icon: "◉", level: 0 },
  { id: "failures", label: "Failure Management", icon: "◉", level: 0 },
  { id: "custom-endpoints", label: "Custom OAI Endpoints", icon: "◉", level: 0 },
  { id: "logging", label: "Logging & Observability", icon: "◉", level: 0 },
  { id: "structured-output", label: "Structured Output", icon: "◉", level: 0 },
  { id: "production", label: "Production Patterns", icon: "◉", level: 0 },
  { id: "checkpointing", label: "Checkpointing", icon: "⬡", level: 1 },
  { id: "streaming", label: "Streaming", icon: "⬡", level: 1 },
  { id: "subgraphs", label: "Subgraphs", icon: "⬡", level: 1 },
];

// ── Syntax Highlighter — single-pass tokenizer (no regex overlap issues) ──
const KEYWORDS = new Set([
  "from","import","class","def","return","if","else","elif","for","while",
  "in","not","and","or","is","True","False","None","async","await","with",
  "as","try","except","raise","lambda","pass","break","continue","yield",
  "global","nonlocal","del","assert","finally","property","self","super",
]);
const BUILTINS = new Set([
  "str","int","float","dict","list","tuple","set","bool","bytes","type",
  "Optional","Union","Any","Literal","TypedDict","Annotated","BaseModel",
  "Field","validator","classmethod","staticmethod","abstractmethod",
  "List","Dict","Tuple","Set","Callable","Iterator","Generator","Sequence",
]);

const C = {
  kw:      "#7ee787",  // keywords — bright green
  builtin: "#a5d6a7",  // builtins — muted green
  str:     "#f4a8a8",  // strings — soft red
  comment: "#546e5a",  // comments — dark muted
  num:     "#ffd280",  // numbers — amber
  cls:     "#79d4cf",  // Classes — teal
  deco:    "#e0a0ff",  // decorators — purple
  plain:   "#c8e6c9",  // plain text
  op:      "#81a880",  // operators/punctuation
};

function tokenize(code) {
  const tokens = [];
  let i = 0;
  const n = code.length;

  const push = (type, val) => tokens.push({ type, val });

  while (i < n) {
    // Comment
    if (code[i] === "#") {
      let j = i;
      while (j < n && code[j] !== "\n") j++;
      push("comment", code.slice(i, j));
      i = j;
      continue;
    }
    // Triple-quoted string
    if ((code[i] === '"' || code[i] === "'") &&
        code.slice(i, i+3) === code[i].repeat(3)) {
      const q = code[i].repeat(3);
      let j = i + 3;
      while (j < n && code.slice(j, j+3) !== q) j++;
      j += 3;
      push("str", code.slice(i, j));
      i = j;
      continue;
    }
    // Single-quoted string
    if (code[i] === '"' || code[i] === "'") {
      const q = code[i];
      let j = i + 1;
      while (j < n && code[j] !== q && code[j] !== "\n") {
        if (code[j] === "\\") j++;
        j++;
      }
      j++;
      push("str", code.slice(i, j));
      i = j;
      continue;
    }
    // Decorator
    if (code[i] === "@" && (i === 0 || code[i-1] === "\n" || code[i-1] === " ")) {
      let j = i + 1;
      while (j < n && /[a-zA-Z0-9_.]/.test(code[j])) j++;
      push("deco", code.slice(i, j));
      i = j;
      continue;
    }
    // Number
    if (/[0-9]/.test(code[i]) && (i === 0 || /\W/.test(code[i-1]))) {
      let j = i;
      while (j < n && /[0-9._xXbBoOeE]/.test(code[j])) j++;
      push("num", code.slice(i, j));
      i = j;
      continue;
    }
    // Word (keyword / builtin / class / identifier)
    if (/[a-zA-Z_]/.test(code[i])) {
      let j = i;
      while (j < n && /[a-zA-Z0-9_]/.test(code[j])) j++;
      const word = code.slice(i, j);
      if (KEYWORDS.has(word)) push("kw", word);
      else if (BUILTINS.has(word)) push("builtin", word);
      else if (/^[A-Z]/.test(word)) push("cls", word);
      else push("plain", word);
      i = j;
      continue;
    }
    // Operators / punctuation
    if (/[+\-*/%=<>!&|^~,.:;()[\]{}]/.test(code[i])) {
      push("op", code[i]);
    } else {
      push("plain", code[i]);
    }
    i++;
  }
  return tokens;
}

function HighlightedCode({ code }) {
  const tokens = tokenize(code);
  const colorMap = {
    kw: C.kw, builtin: C.builtin, str: C.str, comment: C.comment,
    num: C.num, cls: C.cls, deco: C.deco, plain: C.plain, op: C.op,
  };
  const styleMap = { comment: { fontStyle: "italic" } };

  return (
    <>
      {tokens.map((t, idx) => (
        <span
          key={idx}
          style={{ color: colorMap[t.type], ...(styleMap[t.type] || {}) }}
        >{t.val}</span>
      ))}
    </>
  );
}

const CodeBlock = ({ code, lang = "python" }) => {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div style={{ position: "relative", margin: "1.5rem 0" }}>
      <div style={{
        background: "#0a0f0a",
        border: "1px solid #1a2e1a",
        borderRadius: "8px",
        overflow: "hidden",
      }}>
        <div style={{
          display: "flex", justifyContent: "space-between", alignItems: "center",
          padding: "7px 16px", background: "#0c160c", borderBottom: "1px solid #1a2e1a",
        }}>
          <span style={{ color: "#3d6b4a", fontSize: "10px", letterSpacing: "0.15em",
            fontFamily: "monospace", textTransform: "uppercase" }}>{lang}</span>
          <button onClick={copy} style={{
            background: "none", border: "1px solid #1e3a1e",
            color: copied ? "#7fff7f" : "#4a7c59",
            padding: "2px 10px", borderRadius: "4px", cursor: "pointer",
            fontSize: "10px", fontFamily: "monospace", letterSpacing: "0.08em",
            transition: "color 0.2s",
          }}>{copied ? "✓ COPIED" : "COPY"}</button>
        </div>
        <pre style={{
          margin: 0, padding: "20px 22px", overflowX: "auto",
          fontSize: "13px", lineHeight: "1.75",
          fontFamily: "'Fira Code', 'Cascadia Code', 'JetBrains Mono', monospace",
          tabSize: 4,
        }}>
          <code style={{ fontFamily: "inherit" }}>
            {lang === "python" || lang === "bash"
              ? <HighlightedCode code={code} />
              : <span style={{ color: C.plain }}>{code}</span>
            }
          </code>
        </pre>
      </div>
    </div>
  );
};

function escHtml(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

const Note = ({ type = "info", children }) => {
  const styles = {
    info: { border: "#1e3a5f", bg: "#0a1929", icon: "ℹ", color: "#64b5f6" },
    warn: { border: "#3a2a00", bg: "#1a1200", icon: "⚠", color: "#ffa726" },
    tip: { border: "#1a3a1a", bg: "#0a1a0a", icon: "◆", color: "#66bb6a" },
    danger: { border: "#3a0a0a", bg: "#1a0505", icon: "✕", color: "#ef5350" },
  };
  const s = styles[type];
  return (
    <div style={{
      border: `1px solid ${s.border}`, background: s.bg, borderRadius: "6px",
      padding: "14px 18px", margin: "1.2rem 0", display: "flex", gap: "12px"
    }}>
      <span style={{ color: s.color, fontSize: "16px", lineHeight: 1.5 }}>{s.icon}</span>
      <div style={{ color: "#c8e6c9", fontSize: "14px", lineHeight: 1.6 }}>{children}</div>
    </div>
  );
};

const Tag = ({ children, color = "#4a7c59" }) => (
  <span style={{
    background: `${color}22`, border: `1px solid ${color}55`, color, borderRadius: "4px",
    padding: "2px 8px", fontSize: "12px", fontFamily: "monospace", marginRight: "6px",
    display: "inline-block", marginBottom: "4px"
  }}>{children}</span>
);

const Diagram = ({ title, children }) => (
  <div style={{
    border: "1px solid #1e3a1e", borderRadius: "8px", background: "#050f05",
    padding: "16px", margin: "1.5rem 0", fontFamily: "monospace",
    overflowX: "auto", WebkitOverflowScrolling: "touch",
  }}>
    {title && <div style={{ color: "#4a7c59", fontSize: "10px", letterSpacing: "0.15em",
      marginBottom: "14px", textTransform: "uppercase" }}>{title}</div>}
    <div style={{ color: "#7cb87c", fontSize: "12px", lineHeight: 1.8, minWidth: "max-content" }}>{children}</div>
  </div>
);

const H1 = ({ children }) => (
  <h1 style={{
    fontFamily: "'DM Serif Display', Georgia, serif",
    fontSize: "clamp(1.6rem, 5vw, 2.4rem)", color: "#e8f5e9",
    fontWeight: 400, margin: "0 0 0.4rem 0", letterSpacing: "-0.02em", lineHeight: 1.2,
    wordBreak: "break-word",
  }}>{children}</h1>
);
const H2 = ({ children }) => (
  <h2 style={{
    fontFamily: "'DM Serif Display', Georgia, serif",
    fontSize: "clamp(1.2rem, 4vw, 1.7rem)", color: "#c8e6c9",
    fontWeight: 400, margin: "2rem 0 0.7rem 0",
    borderBottom: "1px solid #1e3a1e", paddingBottom: "7px",
    wordBreak: "break-word",
  }}>{children}</h2>
);
const H3 = ({ children }) => (
  <h3 style={{
    fontFamily: "monospace", fontSize: "clamp(0.75rem, 2.5vw, 0.95rem)",
    color: "#81c784", fontWeight: 600,
    margin: "1.8rem 0 0.5rem 0", textTransform: "uppercase", letterSpacing: "0.1em",
  }}>{children}</h3>
);
const P = ({ children }) => (
  <p style={{
    color: "#a5c8a5", lineHeight: 1.8, margin: "0 0 1rem 0",
    fontSize: "clamp(13px, 3.5vw, 15px)", wordBreak: "break-word",
  }}>{children}</p>
);
const Li = ({ children }) => (
  <li style={{
    color: "#a5c8a5", lineHeight: 1.8, margin: "4px 0",
    fontSize: "clamp(13px, 3.5vw, 15px)",
  }}>{children}</li>
);

// ─── SECTION CONTENT ────────────────────────────────────────────────────────

const sections = {
  intro: () => (
    <div>
      <H1>LangGraph: The Complete Guide</H1>
      <P style={{ color: "#66bb6a", fontSize: "17px" }}>From first graph to production-grade multi-agent systems.</P>
      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", margin: "1rem 0 2rem" }}>
        <Tag color="#66bb6a">v0.2+</Tag><Tag color="#64b5f6">Python</Tag><Tag color="#ffa726">Production</Tag>
        <Tag color="#ba68c8">Multi-Agent</Tag><Tag color="#ef9a9a">Human-in-Loop</Tag>
      </div>
      <P>LangGraph is a framework by LangChain for building <strong style={{ color: "#c8e6c9" }}>stateful, cyclic, multi-actor</strong> applications with LLMs. Unlike simple chains, LangGraph lets you build agents that loop, branch, remember, hand off to humans, recover from errors, and collaborate — all while being fully observable.</P>
      <P>Think of LangGraph as a <strong style={{ color: "#c8e6c9" }}>state machine where each node is an LLM call or tool execution</strong>, and edges define the flow — including conditional branching based on what the LLM decided to do.</P>

      <H2>Why LangGraph over other frameworks?</H2>
      <Diagram title="Capability Comparison">
        <pre>{`
  Framework        Cycles   State   Multi-Agent   HITL   Streaming   Checkpoints
  ─────────────────────────────────────────────────────────────────────────────
  LangChain LCEL     ✕       ✕          ✕          ✕        ✓           ✕
  LangGraph          ✓       ✓          ✓          ✓        ✓           ✓
  AutoGen            ✓       ✕          ✓          ~        ✕           ✕
  CrewAI             ✓       ~          ✓          ~        ✕           ✕
  Raw OpenAI API     ✕       ✕          ✕          ✕        ✓           ✕
`}</pre>
      </Diagram>

      <H2>Mental Model</H2>
      <Diagram title="Graph Execution Flow">
        <pre>{`
  ┌─────────────────────────────────────────────────────┐
  │                   StateGraph                        │
  │                                                     │
  │   START → [node_A] ──→ [node_B] ──→ [node_C] → END │
  │                  ↑          │                       │
  │                  └──────────┘                       │
  │               (conditional loop)                    │
  │                                                     │
  │  State flows through nodes. Each node reads from    │
  │  state, does work, returns updates to state.        │
  └─────────────────────────────────────────────────────┘
`}</pre>
      </Diagram>

      <H2>Installation</H2>
      <CodeBlock lang="bash" code={`pip install langgraph langchain-openai langchain-core
pip install langgraph-sdk          # For LangGraph Platform
pip install langsmith               # For tracing/observability`} />

      <Note type="tip">LangGraph is built on top of LangChain but you don't have to use LangChain components. You can use any LLM SDK — raw OpenAI, Anthropic, Mistral — LangGraph just orchestrates the flow.</Note>
    </div>
  ),

  concepts: () => (
    <div>
      <H1>Core Concepts</H1>
      <P>Three primitives power everything in LangGraph: <strong style={{ color: "#c8e6c9" }}>State</strong>, <strong style={{ color: "#c8e6c9" }}>Nodes</strong>, and <strong style={{ color: "#c8e6c9" }}>Edges</strong>. Master these and you can build any agentic system.</P>

      <Diagram title="The Three Pillars">
        <pre>{`
  ┌──────────────┐    ┌──────────────┐    ┌──────────────────────┐
  │    STATE     │    │    NODES     │    │        EDGES         │
  │              │    │              │    │                      │
  │ TypedDict or │    │ Python funcs │    │ Static: A → B        │
  │ Pydantic     │    │ that receive │    │ Conditional: depends │
  │ schema def.  │    │ state and    │    │ on state value       │
  │ the shape of │    │ return state │    │ START → first node   │
  │ all shared   │    │ updates      │    │ node → END to stop   │
  │ memory       │    │              │    │                      │
  └──────────────┘    └──────────────┘    └──────────────────────┘
`}</pre>
      </Diagram>
    </div>
  ),

  state: () => (
    <div>
      <H1>State & Schema</H1>
      <P>State is the <strong style={{ color: "#c8e6c9" }}>shared memory</strong> of your graph. Every node reads from it, every node writes back to it. Think of it as a baton passed between runners in a relay race — each runner can read what's on the baton and add their own marks.</P>

      <H2>TypedDict State (Basic)</H2>
      <CodeBlock code={`from typing import TypedDict, Annotated, List
from langgraph.graph import StateGraph, add_messages
from langchain_core.messages import BaseMessage

# The simplest possible state
class SimpleState(TypedDict):
    messages: Annotated[List[BaseMessage], add_messages]
    # add_messages is a REDUCER — it appends new messages
    # instead of replacing the list. Critical distinction!`} />

      <H2>Understanding Reducers</H2>
      <P>By default, state updates <em>replace</em> the value. Reducers let you define <strong style={{ color: "#c8e6c9" }}>how updates are merged</strong>. This is fundamental to avoiding accidental data loss in concurrent or multi-node graphs.</P>
      <CodeBlock code={`from operator import add
from typing import Annotated

# Without reducer: last-write-wins (replacement)
class BasicState(TypedDict):
    counter: int           # Node returns {"counter": 5} → replaces

# With reducer: custom merge logic
class ReducerState(TypedDict):
    messages: Annotated[list, add_messages]  # Appends messages
    steps: Annotated[list, add]              # Appends any list
    count: Annotated[int, lambda a, b: a+b] # Custom: adds integers

# Custom reducer function
def merge_dicts(existing: dict, new: dict) -> dict:
    return {**existing, **new}

class AdvancedState(TypedDict):
    metadata: Annotated[dict, merge_dicts]  # Deep merges dicts`} />

      <H2>Rich Production State</H2>
      <CodeBlock code={`from typing import TypedDict, Annotated, List, Optional, Any
from langgraph.graph.message import add_messages
from langchain_core.messages import BaseMessage
import operator

class AgentState(TypedDict):
    # Conversation history — always use add_messages for messages
    messages: Annotated[List[BaseMessage], add_messages]
    
    # Current task being worked on
    task: str
    
    # Plan steps (replaced each time agent re-plans)
    plan: Optional[List[str]]
    
    # Accumulated results across multiple tool calls
    tool_results: Annotated[List[dict], operator.add]
    
    # How many times we've looped (used to break infinite loops)
    iteration_count: Annotated[int, lambda a, b: a + b]
    
    # Signals the graph to end (checked in conditional edges)
    should_end: bool
    
    # Error tracking
    last_error: Optional[str]
    
    # Human feedback injected during HITL pauses  
    human_feedback: Optional[str]
    
    # Structured final output
    final_answer: Optional[Any]`} />

      <H2>Pydantic State (Validation)</H2>
      <CodeBlock code={`from pydantic import BaseModel, Field
from typing import Optional, List

# For production — Pydantic gives runtime validation
class ValidatedState(BaseModel):
    query: str = Field(..., description="User query")
    attempts: int = Field(default=0, ge=0, le=10)
    results: List[str] = Field(default_factory=list)
    confidence: float = Field(default=0.0, ge=0.0, le=1.0)
    
    class Config:
        # Allows state to be updated immutably
        frozen = False

# Use it in your graph the same way
builder = StateGraph(ValidatedState)`} />

      <Note type="tip">Use <code style={{ color: "#81c784" }}>add_messages</code> for any message list. It handles deduplication by message ID and properly appends. Never use a plain list reducer for messages.</Note>

      <H2>State Channels & Isolation</H2>
      <CodeBlock code={`# Advanced: input/output state schemas let you control 
# what enters and exits the graph independently

class InputSchema(TypedDict):
    user_query: str
    session_id: str

class OutputSchema(TypedDict):
    response: str
    sources: List[str]
    confidence: float

class InternalState(TypedDict):
    # All internal working state
    messages: Annotated[list, add_messages]
    user_query: str
    session_id: str
    retrieved_docs: List[str]
    draft_response: str
    response: str
    sources: List[str]
    confidence: float

# Control graph's public API surface
builder = StateGraph(
    InternalState,
    input=InputSchema,    # Only these fields accepted at START
    output=OutputSchema   # Only these fields returned at END
)`} />
    </div>
  ),

  nodes: () => (
    <div>
      <H1>Nodes</H1>
      <P>A node is any Python function (or async function) that takes the current state and returns a dictionary of state updates. Nodes are where your <strong style={{ color: "#c8e6c9" }}>LLM calls, tool executions, and business logic</strong> live.</P>

      <H2>Basic Node Anatomy</H2>
      <CodeBlock code={`from langchain_openai import ChatOpenAI
from langchain_core.messages import SystemMessage

llm = ChatOpenAI(model="gpt-4o", temperature=0)

# Synchronous node
def call_model(state: AgentState) -> dict:
    # 1. Read from state
    messages = state["messages"]
    
    # 2. Do work (LLM call, tool call, data processing...)
    system = SystemMessage(content="You are a helpful assistant.")
    response = llm.invoke([system] + messages)
    
    # 3. Return ONLY the fields you want to update
    # Don't return the whole state — just the changes!
    return {"messages": [response]}

# Async node (preferred for production)
async def call_model_async(state: AgentState) -> dict:
    messages = state["messages"]
    system = SystemMessage(content="You are a helpful assistant.")
    response = await llm.ainvoke([system] + messages)
    return {"messages": [response]}`} />

      <H2>Node with Tool Binding</H2>
      <CodeBlock code={`from langchain_core.tools import tool
from langgraph.prebuilt import ToolNode

@tool
def search_web(query: str) -> str:
    """Search the web for current information."""
    # Your actual search implementation
    return f"Results for: {query}"

@tool
def calculate(expression: str) -> float:
    """Evaluate a mathematical expression."""
    return eval(expression)  # Use safer eval in production

# Bind tools to LLM — model can now request tool calls
llm_with_tools = llm.bind_tools([search_web, calculate])

def agent_node(state: AgentState) -> dict:
    messages = state["messages"]
    response = llm_with_tools.invoke(messages)
    # If model wants a tool, response.tool_calls will be populated
    return {"messages": [response]}

# ToolNode automatically executes tool calls from last message
tool_node = ToolNode([search_web, calculate])`} />

      <H2>Node Best Practices</H2>
      <CodeBlock code={`# ✓ GOOD: Return minimal state changes
def good_node(state: AgentState) -> dict:
    result = do_work(state["query"])
    return {"last_result": result, "iteration_count": 1}

# ✗ BAD: Don't return the full state — merging handles that
def bad_node(state: AgentState) -> dict:
    state["last_result"] = do_work(state["query"])
    state["iteration_count"] += 1
    return state  # Don't do this!

# ✓ GOOD: Track errors within nodes
def safe_node(state: AgentState) -> dict:
    try:
        result = risky_operation(state["query"])
        return {"result": result, "last_error": None}
    except Exception as e:
        return {"last_error": str(e), "result": None}

# ✓ GOOD: Use config for runtime customization
from langchain_core.runnables import RunnableConfig

def configurable_node(state: AgentState, config: RunnableConfig) -> dict:
    # Access runtime config passed to graph.invoke()
    user_id = config.get("configurable", {}).get("user_id")
    temperature = config.get("configurable", {}).get("temperature", 0.7)
    llm = ChatOpenAI(temperature=temperature)
    response = llm.invoke(state["messages"])
    return {"messages": [response]}`} />

      <Note type="info">Nodes can be <strong>any callable</strong> — including LangChain chains, classes with <code>__call__</code>, or even pre-built nodes like <code>ToolNode</code> from <code>langgraph.prebuilt</code>.</Note>
    </div>
  ),

  edges: () => (
    <div>
      <H1>Edges & Routing</H1>
      <P>Edges define <strong style={{ color: "#c8e6c9" }}>how the graph flows</strong> from one node to the next. This is where LangGraph gets powerful — conditional edges let the LLM decide where to go next.</P>

      <H2>Edge Types</H2>
      <Diagram title="Edge Taxonomy">
        <pre>{`
  1. STATIC EDGE          graph.add_edge("node_a", "node_b")
     Always goes A → B

  2. CONDITIONAL EDGE     graph.add_conditional_edges("node_a", router_fn)
     router_fn(state) returns next node name (or list for parallel)

  3. START EDGE           graph.add_edge(START, "first_node")
     Enters the graph

  4. END EDGE             graph.add_edge("last_node", END)
     Or: return END from conditional router
`}</pre>
      </Diagram>

      <H2>Static Edges</H2>
      <CodeBlock code={`from langgraph.graph import StateGraph, START, END

builder = StateGraph(AgentState)
builder.add_node("planner", planner_node)
builder.add_node("executor", executor_node)
builder.add_node("reviewer", reviewer_node)

# Always goes: START → planner → executor → reviewer → END
builder.add_edge(START, "planner")
builder.add_edge("planner", "executor")
builder.add_edge("executor", "reviewer")
builder.add_edge("reviewer", END)`} />

      <H2>Conditional Edges — The Core of Agent Logic</H2>
      <CodeBlock code={`from langchain_core.messages import AIMessage

def should_continue(state: AgentState) -> str:
    """Router: decides what happens after the agent runs."""
    messages = state["messages"]
    last_message = messages[-1]
    
    # If the LLM produced tool calls → go execute tools
    if isinstance(last_message, AIMessage) and last_message.tool_calls:
        return "tools"
    
    # If we've iterated too many times → force end
    if state.get("iteration_count", 0) >= 10:
        return "end"
    
    # If last_error is set → go to error handler
    if state.get("last_error"):
        return "error_handler"
    
    # Otherwise → done
    return "end"

builder.add_conditional_edges(
    "agent",               # From this node
    should_continue,       # Use this function to decide
    {
        "tools": "tool_executor",     # Map return value → node name
        "end": END,
        "error_handler": "error_node"
    }
)`} />

      <H2>Parallel Edges (Fan-Out)</H2>
      <CodeBlock code={`# Fan-out: run multiple nodes in parallel after one node
def fan_out_router(state: AgentState) -> list[str]:
    """Return a LIST to run nodes in parallel."""
    return ["researcher_a", "researcher_b", "researcher_c"]

builder.add_conditional_edges("coordinator", fan_out_router)

# Fan-in: collect results from parallel nodes
# Use a reducer in state to accumulate parallel results
class ParallelState(TypedDict):
    query: str
    research_results: Annotated[list, operator.add]  # Parallel nodes all append here

def researcher_a(state):
    result = search_source_a(state["query"])
    return {"research_results": [{"source": "a", "data": result}]}

def researcher_b(state):
    result = search_source_b(state["query"])
    return {"research_results": [{"source": "b", "data": result}]}

# Add a join node after parallel execution
builder.add_edge("researcher_a", "aggregator")
builder.add_edge("researcher_b", "aggregator")
builder.add_edge("researcher_c", "aggregator")`} />

      <H2>Send API for Dynamic Parallelism</H2>
      <CodeBlock code={`from langgraph.types import Send

# When you don't know at compile time how many parallel branches you need
def create_research_tasks(state: AgentState):
    """Dynamically spawn N parallel agents based on state."""
    topics = state["topics_to_research"]  # Could be 2 or 20 topics
    
    # Send creates a parallel branch for each topic
    # Each branch runs the same node but with different sub-state
    return [
        Send("research_agent", {"topic": topic, "depth": "deep"})
        for topic in topics
    ]

builder.add_conditional_edges(
    "task_splitter",
    create_research_tasks,  # Returns list of Send objects
)
# research_agent runs N times in parallel, one per topic`} />

      <Note type="tip">The <code>Send</code> API is essential for map-reduce patterns — split work dynamically, parallelize, then aggregate. Perfect for research agents that need to investigate multiple topics simultaneously.</Note>
    </div>
  ),

  actors: () => (
    <div>
      <H1>Actors & Roles in LangGraph</H1>
      <P>LangGraph systems involve multiple distinct <strong style={{ color: "#c8e6c9" }}>actors</strong> — entities that participate in the graph execution. Understanding who does what prevents confusion when designing complex systems.</P>

      <Diagram title="Actor Map">
        <pre>{`
  ┌─────────────────────────────────────────────────────────────┐
  │                    LANGGRAPH RUNTIME                        │
  │                                                             │
  │  ┌──────────────┐   ┌─────────────┐   ┌────────────────┐   │
  │  │  ORCHESTRATOR│   │    AGENT    │   │     HUMAN      │   │
  │  │              │   │             │   │                │   │
  │  │ The graph    │   │ LLM-powered │   │ Approves,      │   │
  │  │ itself.      │   │ node. Reads │   │ corrects, or   │   │
  │  │ Routes,      │   │ state, calls│   │ provides input │   │
  │  │ schedules,   │   │ tools,      │   │ at interrupt   │   │
  │  │ manages flow │   │ decides     │   │ points         │   │
  │  └──────────────┘   └─────────────┘   └────────────────┘   │
  │                                                             │
  │  ┌──────────────┐   ┌─────────────┐   ┌────────────────┐   │
  │  │    TOOL      │   │  SUBGRAPH   │   │  CHECKPOINTER  │   │
  │  │              │   │             │   │                │   │
  │  │ Executes     │   │ A nested    │   │ Persists state │   │
  │  │ specific     │   │ graph that  │   │ between steps  │   │
  │  │ actions.     │   │ acts as a   │   │ for resumption │   │
  │  │ External API │   │ single node │   │ and HITL       │   │
  │  └──────────────┘   └─────────────┘   └────────────────┘   │
  └─────────────────────────────────────────────────────────────┘
`}</pre>
      </Diagram>

      <H2>The Orchestrator</H2>
      <P>The graph itself acts as an orchestrator. It owns the execution loop, decides which node runs next (via edges), manages state, and invokes the checkpointer. You never call nodes directly — you invoke the graph.</P>
      <CodeBlock code={`# The graph IS the orchestrator
graph = builder.compile(checkpointer=checkpointer)

# Orchestrator runs the full workflow
result = await graph.ainvoke(
    {"messages": [HumanMessage(content="Research quantum computing")]},
    config={"configurable": {"thread_id": "session-001"}}
)`} />

      <H2>The Agent</H2>
      <P>An agent is an LLM-backed node that makes decisions. It reads state, reasons about what to do next, optionally invokes tools, and updates state with its findings or decisions.</P>
      <CodeBlock code={`class ReActAgent:
    """A full ReAct-style agent as a class-based node."""
    
    def __init__(self, llm, tools: list, system_prompt: str):
        self.llm = llm.bind_tools(tools)
        self.system_prompt = system_prompt
    
    def __call__(self, state: AgentState) -> dict:
        """This is what gets registered as a graph node."""
        messages = [
            SystemMessage(content=self.system_prompt)
        ] + state["messages"]
        
        response = self.llm.invoke(messages)
        return {"messages": [response], "iteration_count": 1}

# Register the agent as a node
agent = ReActAgent(
    llm=ChatOpenAI(model="gpt-4o"),
    tools=[search_web, calculate, read_file],
    system_prompt="You are a research analyst. Use tools to find accurate data."
)
builder.add_node("agent", agent)`} />

      <H2>The Tool Executor</H2>
      <P>Tools execute real-world actions. LangGraph's <code style={{ color: "#81c784" }}>ToolNode</code> handles the boilerplate of executing all requested tool calls and injecting results back into message history.</P>
      <CodeBlock code={`from langgraph.prebuilt import ToolNode
from langchain_core.tools import tool, StructuredTool
from pydantic import BaseModel

# Define tools
@tool
def read_file(filepath: str) -> str:
    """Read a file from disk."""
    with open(filepath, 'r') as f:
        return f.read()

class WriteFileArgs(BaseModel):
    filepath: str
    content: str

def write_file_fn(filepath: str, content: str) -> str:
    with open(filepath, 'w') as f:
        f.write(content)
    return f"Written {len(content)} bytes to {filepath}"

write_file = StructuredTool.from_function(
    func=write_file_fn,
    name="write_file",
    description="Write content to a file",
    args_schema=WriteFileArgs
)

# ToolNode handles execution + error formatting automatically
tool_node = ToolNode(
    tools=[read_file, write_file],
    handle_tool_errors=True  # Catches exceptions, returns error messages
)`} />

      <H2>The Human Actor</H2>
      <P>The human interrupts the flow at defined breakpoints to review, correct, or approve agent actions. LangGraph uses <code style={{ color: "#81c784" }}>interrupt()</code> to pause execution and await human input.</P>
      <CodeBlock code={`from langgraph.types import interrupt

def human_review_node(state: AgentState) -> dict:
    """Pause here for a human to review."""
    # This raises an Interrupt — graph pauses, state is saved
    human_decision = interrupt({
        "question": "Please review the agent's plan:",
        "plan": state["plan"],
        "options": ["approve", "reject", "modify"]
    })
    
    # Execution resumes here after human provides input
    if human_decision["choice"] == "approve":
        return {"human_feedback": "approved", "plan": state["plan"]}
    elif human_decision["choice"] == "modify":
        return {"plan": human_decision["modified_plan"], "human_feedback": "modified"}`} />
    </div>
  ),

  "single-agent": () => (
    <div>
      <H1>Building a Single AI Agent</H1>
      <P>A complete, production-ready single agent follows the <strong style={{ color: "#c8e6c9" }}>ReAct pattern</strong>: Reason → Act → Observe → Reason → Act… until done. Let's build one from scratch with all best practices.</P>

      <H2>Complete ReAct Agent</H2>
      <CodeBlock code={`import asyncio
from typing import TypedDict, Annotated, List, Optional
from langchain_openai import ChatOpenAI
from langchain_core.messages import BaseMessage, SystemMessage, HumanMessage
from langchain_core.tools import tool
from langgraph.graph import StateGraph, START, END
from langgraph.graph.message import add_messages
from langgraph.prebuilt import ToolNode
from langgraph.checkpoint.memory import MemorySaver

# ─── STATE ───────────────────────────────────────────────────────────────
class AgentState(TypedDict):
    messages: Annotated[List[BaseMessage], add_messages]
    iteration_count: Annotated[int, lambda a, b: a + b]

# ─── TOOLS ───────────────────────────────────────────────────────────────
@tool
def web_search(query: str) -> str:
    """Search the web for up-to-date information on any topic."""
    # Production: use real search API (Tavily, SerpAPI, etc.)
    return f"[Search results for '{query}': Found 5 relevant articles...]"

@tool
def python_repl(code: str) -> str:
    """Execute Python code and return the output."""
    import io, contextlib
    stdout = io.StringIO()
    try:
        with contextlib.redirect_stdout(stdout):
            exec(code, {})
        return stdout.getvalue() or "Code executed successfully (no output)"
    except Exception as e:
        return f"Error: {type(e).__name__}: {e}"

tools = [web_search, python_repl]

# ─── LLM ─────────────────────────────────────────────────────────────────
llm = ChatOpenAI(model="gpt-4o", temperature=0)
llm_with_tools = llm.bind_tools(tools)

SYSTEM_PROMPT = """You are an expert research and coding assistant.
Use available tools to answer questions accurately.
Always verify information with web_search before answering factual questions.
Use python_repl for calculations and data analysis.
Be thorough but concise in your responses."""

# ─── NODES ───────────────────────────────────────────────────────────────
def agent(state: AgentState) -> dict:
    """Core agent node — LLM decides what to do next."""
    system = SystemMessage(content=SYSTEM_PROMPT)
    response = llm_with_tools.invoke([system] + state["messages"])
    return {
        "messages": [response],
        "iteration_count": 1  # Reducer adds 1 each call
    }

# ─── ROUTING ─────────────────────────────────────────────────────────────
def route_after_agent(state: AgentState) -> str:
    """Decide: call tools, or are we done?"""
    last_message = state["messages"][-1]
    
    # Safety: prevent infinite loops
    if state.get("iteration_count", 0) >= 15:
        return "end"
    
    # If model requested tool calls → execute them
    if hasattr(last_message, "tool_calls") and last_message.tool_calls:
        return "tools"
    
    return "end"

# ─── BUILD GRAPH ─────────────────────────────────────────────────────────
builder = StateGraph(AgentState)

builder.add_node("agent", agent)
builder.add_node("tools", ToolNode(tools))

builder.add_edge(START, "agent")
builder.add_conditional_edges(
    "agent",
    route_after_agent,
    {"tools": "tools", "end": END}
)
builder.add_edge("tools", "agent")  # After tools → back to agent

# ─── COMPILE ─────────────────────────────────────────────────────────────
memory = MemorySaver()  # In-memory checkpointer (use DB in production)
graph = builder.compile(checkpointer=memory)

# ─── RUN ─────────────────────────────────────────────────────────────────
async def run():
    config = {"configurable": {"thread_id": "session-001"}}
    
    result = await graph.ainvoke(
        {"messages": [HumanMessage(content="What's 2^100 and is it prime?")]},
        config=config
    )
    
    print(result["messages"][-1].content)

asyncio.run(run())`} />

      <H2>Visualizing the Graph</H2>
      <CodeBlock code={`# Generate ASCII or Mermaid visualization of your graph
print(graph.get_graph().draw_ascii())

# Or generate Mermaid diagram (paste to mermaid.live)
print(graph.get_graph().draw_mermaid())

# Save as PNG (requires graphviz)
from IPython.display import Image, display
display(Image(graph.get_graph().draw_mermaid_png()))`} />

      <H2>Multi-Turn Conversation</H2>
      <CodeBlock code={`# Same thread_id = same conversation context
config = {"configurable": {"thread_id": "user-42-session"}}

# Turn 1
await graph.ainvoke(
    {"messages": [HumanMessage("What is LangGraph?")]},
    config=config
)

# Turn 2 — graph remembers previous messages via checkpointer
await graph.ainvoke(
    {"messages": [HumanMessage("Can you give me a code example?")]},
    config=config
)

# Turn 3 — can reference entire conversation history
await graph.ainvoke(
    {"messages": [HumanMessage("Now compare it to what you said about AutoGen")]},
    config=config
)

# Inspect the current state at any point
snapshot = graph.get_state(config)
print(f"Messages so far: {len(snapshot.values['messages'])}")`} />
    </div>
  ),

  tools: () => (
    <div>
      <H1>Tools — Deep Dive</H1>
      <P>Tools are how agents interact with the real world. LangGraph treats tools as first-class citizens with rich support for schemas, error handling, injection, and agent-specific customization.</P>

      <H2>Tool Creation Patterns</H2>
      <CodeBlock code={`from langchain_core.tools import tool, StructuredTool, BaseTool
from pydantic import BaseModel, Field
from typing import Optional, Type

# ── Pattern 1: @tool decorator (simplest) ─────────────────────────────
@tool
def get_weather(city: str, units: str = "celsius") -> str:
    """Get current weather for a city. Units: celsius or fahrenheit."""
    # Type hints and docstring auto-generate the JSON schema for the LLM
    return f"Weather in {city}: 22°{units[0].upper()}, partly cloudy"

# ── Pattern 2: StructuredTool with Pydantic schema ──────────────────
class DatabaseQueryArgs(BaseModel):
    table: str = Field(..., description="Table name to query")
    conditions: dict = Field(default={}, description="WHERE conditions")
    limit: int = Field(default=10, ge=1, le=1000)
    
def query_db(table: str, conditions: dict, limit: int) -> list:
    """Query database with structured parameters."""
    # production query logic here
    return [{"id": 1, "result": "example"}]

db_tool = StructuredTool.from_function(
    func=query_db,
    name="query_database",
    description="Query the application database",
    args_schema=DatabaseQueryArgs,
    return_direct=False  # Return to agent for interpretation
)

# ── Pattern 3: Full class-based tool (max control) ──────────────────
class SmartSearchTool(BaseTool):
    name: str = "smart_search"
    description: str = "Intelligently search multiple data sources"
    
    # Extra fields (not tool args, but tool configuration)
    api_key: str = ""
    max_results: int = 5
    
    class Config:
        arbitrary_types_allowed = True
    
    def _run(self, query: str, source: str = "web") -> str:
        """Sync execution."""
        return self._search(query, source)
    
    async def _arun(self, query: str, source: str = "web") -> str:
        """Async execution (called when graph runs async)."""
        import asyncio
        return await asyncio.to_thread(self._search, query, source)
    
    def _search(self, query, source):
        return f"Results from {source}: {query[:50]}..."

smart_search = SmartSearchTool(api_key="your-key", max_results=10)`} />

      <H2>Tool Error Handling</H2>
      <CodeBlock code={`from langchain_core.tools import ToolException

@tool
def safe_api_call(endpoint: str, params: dict) -> str:
    """Call an external API safely."""
    import requests
    try:
        response = requests.get(endpoint, params=params, timeout=10)
        response.raise_for_status()
        return response.json()
    except requests.Timeout:
        raise ToolException(f"API call timed out after 10s: {endpoint}")
    except requests.HTTPError as e:
        raise ToolException(f"HTTP {e.response.status_code}: {e.response.text[:200]}")
    except Exception as e:
        raise ToolException(f"Unexpected error: {str(e)}")

# ToolNode configuration for robust error handling
from langgraph.prebuilt import ToolNode

# Option 1: handle_tool_errors=True (default) — catch all errors
# Returns error message as tool result; agent can retry or give up
tool_node = ToolNode(tools, handle_tool_errors=True)

# Option 2: Custom error handler
def custom_error_handler(error: ToolException) -> str:
    return (
        f"Tool failed: {error.args[0]}\\n"
        f"Please try a different approach or inform the user."
    )
    
tool_node = ToolNode(
    tools, 
    handle_tool_errors=custom_error_handler
)

# Option 3: Fallback tool
@tool
def fallback_search(query: str) -> str:
    """Backup search when primary search fails."""
    return "Using cached results..."

tool_node = ToolNode(
    tools,
    handle_tool_errors=lambda e: fallback_search.invoke({"query": "general"})
)`} />

      <H2>Injecting Context into Tools</H2>
      <CodeBlock code={`from langchain_core.tools import InjectedToolArg
from langchain_core.runnables import RunnableConfig
from langgraph.store.base import BaseStore
from typing import Annotated

# Inject config values into tools WITHOUT exposing to LLM
@tool
def personalized_search(
    query: str,  # LLM provides this
    user_id: Annotated[str, InjectedToolArg],  # Injected from config
    config: Annotated[RunnableConfig, InjectedToolArg]  # Full config
) -> str:
    """Search with user-specific preferences applied."""
    # user_id and config are injected automatically — LLM never sees them
    prefs = get_user_preferences(user_id)
    return f"Personalized results for {user_id}: {query}"

# Long-term memory store injection  
@tool
def remember_fact(
    fact: str,
    store: Annotated[BaseStore, InjectedToolArg]  # Graph's memory store
) -> str:
    """Save a fact to long-term memory."""
    store.put(("memories",), "key", {"fact": fact})
    return f"Remembered: {fact}"

# When invoking the graph, config flows through automatically
graph.invoke(
    input,
    config={
        "configurable": {
            "thread_id": "thread-1",
            "user_id": "user-42"  # Auto-injected into tools
        }
    }
)`} />
    </div>
  ),

  "tools-per-agent": () => (
    <div>
      <H1>Tools Per Agent</H1>
      <P>In multi-agent systems, each agent should have <strong style={{ color: "#c8e6c9" }}>only the tools it needs</strong>. This follows the principle of least privilege and prevents agents from making unintended cross-domain actions.</P>

      <H2>Scoped Tool Assignment</H2>
      <CodeBlock code={`from langchain_openai import ChatOpenAI
from langchain_core.tools import tool

# ── Define domain-specific tools ─────────────────────────────────────
@tool
def search_arxiv(query: str) -> str:
    """Search academic papers on ArXiv."""
    return f"ArXiv papers: {query}"

@tool
def search_github(repo_query: str) -> str:
    """Search GitHub repositories."""
    return f"GitHub repos: {repo_query}"

@tool
def write_code(language: str, task: str) -> str:
    """Write code in specified language."""
    return f"code block in {language}: # Code for: {task}"

@tool
def run_tests(test_file: str) -> str:
    """Execute test suite and return results."""
    return f"Tests passed: 42/42 in {test_file}"

@tool
def send_email(to: str, subject: str, body: str) -> str:
    """Send an email notification."""
    return f"Email sent to {to}"

@tool
def post_to_slack(channel: str, message: str) -> str:
    """Post message to Slack channel."""
    return f"Posted to #{channel}"

# ── Create specialized agents with scoped tools ───────────────────
llm = ChatOpenAI(model="gpt-4o", temperature=0)

# Research agent: only search tools
research_tools = [search_arxiv, search_github]
research_llm = llm.bind_tools(research_tools)

def research_agent(state) -> dict:
    """Can only search. Cannot write code or send notifications."""
    response = research_llm.invoke(state["messages"])
    return {"messages": [response]}

# Coding agent: only code tools
coding_tools = [write_code, run_tests]
coding_llm = llm.bind_tools(coding_tools)

def coding_agent(state) -> dict:
    """Can only write and test code. Cannot search or notify."""
    response = coding_llm.invoke(state["messages"])
    return {"messages": [response]}

# Notification agent: only comm tools
notif_tools = [send_email, post_to_slack]
notif_llm = llm.bind_tools(notif_tools)

def notification_agent(state) -> dict:
    """Can only send notifications."""
    response = notif_llm.invoke(state["messages"])
    return {"messages": [response]}

# Separate ToolNodes per agent (IMPORTANT!)
from langgraph.prebuilt import ToolNode

research_tool_node = ToolNode(research_tools)
coding_tool_node = ToolNode(coding_tools)
notif_tool_node = ToolNode(notif_tools)

# Build graph with scoped tool nodes
builder = StateGraph(AgentState)
builder.add_node("researcher", research_agent)
builder.add_node("researcher_tools", research_tool_node)
builder.add_node("coder", coding_agent)
builder.add_node("coder_tools", coding_tool_node)
builder.add_node("notifier", notification_agent)
builder.add_node("notifier_tools", notif_tool_node)`} />

      <Note type="warn">Always create <strong>separate ToolNode instances</strong> for each agent. Never share a ToolNode between agents — it would expose all tools to all agents, defeating the purpose of scoping.</Note>

      <H2>Dynamic Tool Selection</H2>
      <CodeBlock code={`# Advanced: dynamically assign tools based on runtime context
from langchain_core.runnables import RunnableConfig

ALL_TOOLS = {
    "search": [search_arxiv, search_github],
    "code": [write_code, run_tests],
    "notify": [send_email, post_to_slack],
    "admin": [search_arxiv, search_github, write_code, run_tests,
              send_email, post_to_slack]  # Full access
}

def dynamic_agent(state: AgentState, config: RunnableConfig) -> dict:
    """Agent that receives tools based on user role at runtime."""
    # Get user role from config
    user_role = config.get("configurable", {}).get("role", "search")
    
    # Select tools dynamically
    available_tools = ALL_TOOLS.get(user_role, ALL_TOOLS["search"])
    
    # Bind appropriate tools
    dynamic_llm = llm.bind_tools(available_tools)
    response = dynamic_llm.invoke(state["messages"])
    return {"messages": [response]}

# Usage: role determines tool access
graph.invoke(
    {"messages": [HumanMessage("Research and implement a sorting algorithm")]},
    config={"configurable": {"thread_id": "t1", "role": "admin"}}
)`} />
    </div>
  ),

  "cross-agent-tools": () => (
    <div>
      <H1>Cross-Agent Tools</H1>
      <P>Cross-agent tools allow one agent to <strong style={{ color: "#c8e6c9" }}>invoke another agent as a tool</strong>. This is the cornerstone of hierarchical multi-agent architectures where specialized sub-agents can be called on demand.</P>

      <H2>Agent-as-Tool Pattern</H2>
      <CodeBlock code={`from langchain_core.tools import tool
from langgraph.graph import StateGraph, START, END

# ── Build a specialized sub-agent ────────────────────────────────────
def build_sql_agent():
    """Creates a self-contained SQL expert agent."""
    from langchain_core.tools import tool
    
    @tool
    def execute_sql(query: str) -> str:
        """Execute a SQL query against the database."""
        # Real DB execution here
        return f"Query result: 42 rows returned"
    
    @tool
    def explain_query_plan(query: str) -> str:
        """Get the execution plan for a SQL query."""
        return f"Query plan: Full table scan on orders..."
    
    sql_tools = [execute_sql, explain_query_plan]
    sql_llm = ChatOpenAI(model="gpt-4o").bind_tools(sql_tools)
    
    class SQLState(TypedDict):
        messages: Annotated[list, add_messages]
    
    def sql_agent_node(state: SQLState) -> dict:
        return {"messages": [sql_llm.invoke(state["messages"])]}
    
    def route(state):
        last = state["messages"][-1]
        return "tools" if last.tool_calls else END
    
    g = StateGraph(SQLState)
    g.add_node("agent", sql_agent_node)
    g.add_node("tools", ToolNode(sql_tools))
    g.add_edge(START, "agent")
    g.add_conditional_edges("agent", route, {"tools": "tools", END: END})
    g.add_edge("tools", "agent")
    return g.compile()

sql_agent_graph = build_sql_agent()

# ── Wrap the sub-agent as a tool ──────────────────────────────────────
@tool
def call_sql_expert(question: str) -> str:
    """Delegate SQL-related questions to the SQL expert agent.
    
    Use this whenever the task requires database queries, 
    data analysis, or SQL optimization.
    """
    result = sql_agent_graph.invoke({
        "messages": [HumanMessage(content=question)]
    })
    return result["messages"][-1].content

@tool
def call_code_reviewer(code: str) -> str:
    """Send code to the code reviewer agent for analysis.
    
    Returns detailed feedback on bugs, style, and performance.
    """
    # code_reviewer_graph would be defined similarly
    result = code_reviewer_graph.invoke({
        "messages": [HumanMessage(content=f"Review this code:\\n{code}")]
    })
    return result["messages"][-1].content

# ── Orchestrator uses agent-tools ─────────────────────────────────────
orchestrator_tools = [call_sql_expert, call_code_reviewer, search_arxiv]
orchestrator_llm = llm.bind_tools(orchestrator_tools)

def orchestrator(state) -> dict:
    """Can call other agents as tools. Delegates specialized work."""
    response = orchestrator_llm.invoke(state["messages"])
    return {"messages": [response]}`} />

      <H2>Shared State / Blackboard Pattern</H2>
      <CodeBlock code={`# Agents that share a common "blackboard" state
class BlackboardState(TypedDict):
    task: str
    findings: Annotated[List[dict], operator.add]  # All agents append
    decisions: Annotated[List[dict], operator.add]
    final_report: Optional[str]

def analyst_a(state: BlackboardState) -> dict:
    """Analyst focusing on quantitative data."""
    llm_response = llm.invoke([
        SystemMessage("You are a quantitative analyst."),
        HumanMessage(f"Analyze: {state['task']}")
    ])
    return {
        "findings": [{"agent": "analyst_a", "analysis": llm_response.content}]
    }

def analyst_b(state: BlackboardState) -> dict:
    """Analyst focusing on qualitative factors."""
    # Can read analyst_a's findings from shared state
    prior_findings = state.get("findings", [])
    context = "\\n".join([f['analysis'] for f in prior_findings])
    
    llm_response = llm.invoke([
        SystemMessage("You are a qualitative analyst."),
        HumanMessage(f"Task: {state['task']}\\nPrior analysis: {context}")
    ])
    return {
        "findings": [{"agent": "analyst_b", "analysis": llm_response.content}]
    }

def synthesizer(state: BlackboardState) -> dict:
    """Reads all findings, produces final report."""
    all_findings = "\\n\\n".join([
        f"[{f['agent']}]: {f['analysis']}" 
        for f in state["findings"]
    ])
    report = llm.invoke([
        SystemMessage("Synthesize all analyses into a coherent report."),
        HumanMessage(all_findings)
    ])
    return {"final_report": report.content}`} />
    </div>
  ),

  "multi-agent": () => (
    <div>
      <H1>Multi-Agent Systems</H1>
      <P>Multi-agent systems let you break complex tasks into specialized agents that collaborate. LangGraph supports multiple architectural patterns — choose based on your coordination needs.</P>

      <H2>Architecture Patterns Overview</H2>
      <Diagram title="Multi-Agent Architectures">
        <pre>{`
  SUPERVISOR                    PIPELINE                     SWARM
  ──────────────────            ──────────────────           ──────────────────
  [Supervisor] decides          [A] → [B] → [C] → [D]       [A] ⇄ [B] ⇄ [C]
       │                        Sequential processing         Peer-to-peer
  ┌────┼────┐                   Each agent refines            Any agent can
  ▼    ▼    ▼                   the previous output           hand off to any
  [A] [B] [C]                                                 other agent
  Workers execute
`}</pre>
      </Diagram>

      <H2>Pipeline Architecture</H2>
      <CodeBlock code={`# Linear pipeline: each agent processes and hands off
class PipelineState(TypedDict):
    original_request: str
    research_summary: Optional[str]
    draft_document: Optional[str]
    reviewed_document: Optional[str]
    final_document: Optional[str]
    messages: Annotated[list, add_messages]

def researcher_node(state: PipelineState) -> dict:
    """Step 1: Research the topic."""
    response = llm.invoke([
        SystemMessage("You are a research specialist. Find key information."),
        HumanMessage(state["original_request"])
    ])
    return {"research_summary": response.content}

def writer_node(state: PipelineState) -> dict:
    """Step 2: Write based on research."""
    response = llm.invoke([
        SystemMessage("You are a technical writer. Write clearly and precisely."),
        HumanMessage(
            f"Write a document about: {state['original_request']}\\n\\n"
            f"Research summary:\\n{state['research_summary']}"
        )
    ])
    return {"draft_document": response.content}

def editor_node(state: PipelineState) -> dict:
    """Step 3: Edit and improve the draft."""
    response = llm.invoke([
        SystemMessage("You are an editor. Improve clarity, fix errors, enhance flow."),
        HumanMessage(f"Edit this document:\\n\\n{state['draft_document']}")
    ])
    return {"reviewed_document": response.content}

def formatter_node(state: PipelineState) -> dict:
    """Step 4: Final formatting and polish."""
    response = llm.invoke([
        SystemMessage("Format this document with proper structure and markdown."),
        HumanMessage(state["reviewed_document"])
    ])
    return {"final_document": response.content}

# Simple linear graph
builder = StateGraph(PipelineState)
for name, node in [("researcher", researcher_node), ("writer", writer_node),
                    ("editor", editor_node), ("formatter", formatter_node)]:
    builder.add_node(name, node)

builder.add_edge(START, "researcher")
builder.add_edge("researcher", "writer")
builder.add_edge("writer", "editor")
builder.add_edge("editor", "formatter")
builder.add_edge("formatter", END)

pipeline = builder.compile()`} />
    </div>
  ),

  "agent-comms": () => (
    <div>
      <H1>Agent Communication</H1>
      <P>Agents in LangGraph communicate through <strong style={{ color: "#c8e6c9" }}>shared state</strong>, <strong style={{ color: "#c8e6c9" }}>message passing</strong>, or <strong style={{ color: "#c8e6c9" }}>direct handoffs</strong>. Each pattern suits different coordination styles.</P>

      <H2>Communication via Shared State</H2>
      <CodeBlock code={`# The simplest: agents read/write to shared TypedDict state
class SharedState(TypedDict):
    task: str
    messages: Annotated[list, add_messages]
    
    # "Mailbox" fields — agents write here for others to read
    research_output: Optional[str]      # Researcher → Writer
    code_output: Optional[str]          # Coder → Reviewer
    review_feedback: Optional[str]      # Reviewer → Coder

def researcher(state: SharedState) -> dict:
    result = llm.invoke(f"Research: {state['task']}")
    # "Sending" to writer by updating shared state
    return {"research_output": result.content}

def writer(state: SharedState) -> dict:
    # "Receiving" research by reading shared state
    research = state.get("research_output", "No research yet")
    result = llm.invoke(f"Write using: {research}")
    return {"messages": [result]}`} />

      <H2>Message-Based Handoffs (Command Pattern)</H2>
      <CodeBlock code={`from langgraph.types import Command

# Agents explicitly hand off to each other using Command
def agent_alice(state) -> Command:
    response = llm.invoke(state["messages"])
    
    if "needs_database" in response.content:
        # Hand off to Bob (database agent) with a message
        return Command(
            goto="agent_bob",
            update={
                "messages": [response],
                "handoff_note": "Alice needs database query help"
            }
        )
    
    return Command(
        goto=END,
        update={"messages": [response]}
    )

def agent_bob(state) -> Command:
    # Bob received handoff from Alice
    note = state.get("handoff_note", "")
    response = llm.invoke([
        SystemMessage(f"Continuing from Alice: {note}"),
        *state["messages"]
    ])
    
    # Bob hands back to Alice when done
    return Command(
        goto="agent_alice",
        update={
            "messages": [response],
            "handoff_note": "Bob completed the database query"
        }
    )

# With Command, you don't need conditional edges — routing is in the node
builder.add_node("agent_alice", agent_alice)
builder.add_node("agent_bob", agent_bob)
builder.add_edge(START, "agent_alice")`} />

      <H2>Structured Handoff with Context</H2>
      <CodeBlock code={`from pydantic import BaseModel

class HandoffPayload(BaseModel):
    """Typed handoff context between agents."""
    from_agent: str
    to_agent: str
    task_context: str
    priority: str = "normal"
    expected_output: str
    deadline_steps: int = 5  # Max steps for receiving agent

class MultiAgentState(TypedDict):
    messages: Annotated[list, add_messages]
    current_agent: str
    handoff: Optional[HandoffPayload]
    completed_tasks: Annotated[list, operator.add]

def coordinator(state: MultiAgentState) -> dict:
    """Decides which agent should work next."""
    analysis = llm.invoke([
        SystemMessage("""You are a coordinator. Decide which agent to activate.
        Agents: researcher, coder, writer, reviewer
        Return JSON: {"next_agent": "name", "task": "what to do"}"""),
        *state["messages"]
    ])
    
    import json
    decision = json.loads(analysis.content)
    
    handoff = HandoffPayload(
        from_agent="coordinator",
        to_agent=decision["next_agent"],
        task_context=decision["task"],
        expected_output="Complete the assigned task"
    )
    
    return {
        "current_agent": decision["next_agent"],
        "handoff": handoff
    }

def route_to_agent(state: MultiAgentState) -> str:
    """Route to the agent specified in current_agent."""
    return state.get("current_agent", END)`} />
    </div>
  ),

  supervisor: () => (
    <div>
      <H1>Supervisor Pattern</H1>
      <P>The supervisor is a controlling agent that <strong style={{ color: "#c8e6c9" }}>decides which worker agent to call</strong> and when to stop. It's the most flexible multi-agent pattern for complex, unpredictable tasks.</P>

      <H2>Classic Supervisor Implementation</H2>
      <CodeBlock code={`from typing import Literal
from langchain_core.prompts import ChatPromptTemplate

WORKER_AGENTS = ["researcher", "coder", "analyst", "writer"]

class RouterOutput(TypedDict):
    next: Literal["researcher", "coder", "analyst", "writer", "FINISH"]
    instructions: str  # Supervisor's instructions to the chosen agent

def build_supervisor():
    prompt = ChatPromptTemplate.from_messages([
        ("system", """You are a supervisor managing a team of AI agents.
        
Available agents:
- researcher: Web searches, data gathering, fact-checking
- coder: Writing code, debugging, technical implementation
- analyst: Data analysis, pattern recognition, insights
- writer: Reports, documentation, summaries

Your job: Given the conversation, decide who should work next.
If all tasks are complete, respond with FINISH.

Respond ONLY with JSON: {{"next": "agent_name", "instructions": "what to do"}}
"""),
        ("placeholder", "{messages}"),
    ])
    
    supervisor_llm = llm.with_structured_output(RouterOutput)
    return prompt | supervisor_llm

supervisor_chain = build_supervisor()

def supervisor_node(state) -> dict:
    result = supervisor_chain.invoke({"messages": state["messages"]})
    return {
        "next_agent": result["next"],
        "supervisor_instructions": result["instructions"]
    }

def route_from_supervisor(state) -> str:
    return state.get("next_agent", "FINISH")

# Worker node factory
def make_worker(name: str, system_prompt: str):
    worker_llm = ChatOpenAI(model="gpt-4o-mini", temperature=0)
    
    def worker(state) -> dict:
        instructions = state.get("supervisor_instructions", "")
        response = worker_llm.invoke([
            SystemMessage(f"{system_prompt}\\nInstructions: {instructions}"),
            *state["messages"]
        ])
        # Worker reports back via messages with its name
        response.name = name
        return {"messages": [response]}
    
    return worker

# Build the supervisor graph
builder = StateGraph(MultiAgentState)

builder.add_node("supervisor", supervisor_node)
builder.add_node("researcher", make_worker("researcher",
    "You are an expert researcher. Find accurate information."))
builder.add_node("coder", make_worker("coder", 
    "You are an expert programmer. Write clean, working code."))
builder.add_node("analyst", make_worker("analyst",
    "You are a data analyst. Provide quantitative insights."))
builder.add_node("writer", make_worker("writer",
    "You are a technical writer. Write clear documentation."))

# Supervisor is the hub — all workers report back to supervisor
builder.add_edge(START, "supervisor")
builder.add_conditional_edges(
    "supervisor",
    route_from_supervisor,
    {
        "researcher": "researcher",
        "coder": "coder", 
        "analyst": "analyst",
        "writer": "writer",
        "FINISH": END
    }
)
# All workers return to supervisor
for worker in ["researcher", "coder", "analyst", "writer"]:
    builder.add_edge(worker, "supervisor")

multi_agent_graph = builder.compile(checkpointer=MemorySaver())`} />

      <Note type="tip">The supervisor pattern works best when tasks are <strong>unpredictable</strong> — you don't know in advance which agents will be needed or in what order. For predictable workflows, use a pipeline instead.</Note>
    </div>
  ),

  swarm: () => (
    <div>
      <H1>Agent Swarm (Peer-to-Peer)</H1>
      <P>In a swarm, <strong style={{ color: "#c8e6c9" }}>agents hand off to each other directly</strong> without a central controller. Each agent decides independently whether to hand off and to whom, based on the task context.</P>

      <H2>Swarm Implementation</H2>
      <CodeBlock code={`from langgraph.types import Command
from langgraph_swarm import create_swarm  # langgraph-swarm package
# OR implement manually as below:

def create_handoff_tool(agent_name: str, description: str):
    """Factory to create handoff tools for each agent."""
    @tool(f"transfer_to_{agent_name}")
    def handoff(reason: str) -> str:
        f"""Transfer the conversation to {agent_name}. {description}
        Use when: {description}
        Args:
            reason: Explain why you're transferring
        """
        # This tool's return value signals the graph to route to agent_name
        return f"Transferred to {agent_name}: {reason}"
    return handoff

# Each agent can hand off to specific other agents
researcher_tools = [
    search_arxiv,
    create_handoff_tool("coder", "when implementation is needed"),
    create_handoff_tool("writer", "when documentation is needed"),
]

coder_tools = [
    write_code, run_tests,
    create_handoff_tool("researcher", "when more information is needed"),
    create_handoff_tool("reviewer", "when code review is needed"),
]

reviewer_tools = [
    create_handoff_tool("coder", "when fixes are required"),
    create_handoff_tool("writer", "when documenting reviewed code"),
]

class SwarmState(TypedDict):
    messages: Annotated[list, add_messages]
    active_agent: str

def make_swarm_agent(name: str, tools: list, persona: str):
    agent_llm = ChatOpenAI(model="gpt-4o").bind_tools(tools)
    
    def node(state: SwarmState) -> Command:
        response = agent_llm.invoke([
            SystemMessage(persona),
            *state["messages"]
        ])
        
        # Check if agent wants to hand off
        if response.tool_calls:
            for tc in response.tool_calls:
                if tc["name"].startswith("transfer_to_"):
                    target = tc["name"].replace("transfer_to_", "")
                    return Command(
                        goto=target,
                        update={
                            "messages": [response],
                            "active_agent": target
                        }
                    )
        
        # No handoff → either use tools or finish
        if response.tool_calls:
            return Command(
                goto=f"{name}_tools",
                update={"messages": [response]}
            )
        
        return Command(goto=END, update={"messages": [response]})
    
    return node

# Build the swarm
builder = StateGraph(SwarmState)
builder.add_node("researcher", make_swarm_agent("researcher", researcher_tools, 
    "You are a researcher. Research deeply, then hand off to appropriate agents."))
builder.add_node("coder", make_swarm_agent("coder", coder_tools,
    "You are a coder. Implement solutions, test them, then hand off."))
builder.add_node("reviewer", make_swarm_agent("reviewer", reviewer_tools,
    "You are a code reviewer. Review critically, request fixes or documentation."))
builder.add_node("writer", make_swarm_agent("writer", [write_file],
    "You are a writer. Document everything clearly, then finish."))

builder.add_edge(START, "researcher")  # Swarm starts with researcher
swarm = builder.compile()`} />
    </div>
  ),

  hitl: () => (
    <div>
      <H1>Human-in-the-Loop (HITL)</H1>
      <P>HITL allows humans to <strong style={{ color: "#c8e6c9" }}>inspect, approve, modify, or redirect</strong> agent actions at critical decision points. It requires a checkpointer to persist state while waiting for human input.</P>

      <H2>Three HITL Patterns</H2>
      <Diagram title="HITL Patterns">
        <pre>{`
  1. APPROVE/REJECT       2. MODIFY STATE         3. PROVIDE INPUT
  ──────────────────      ──────────────────       ──────────────────
  Agent plans action      Agent produces draft     Agent needs info
        │                       │                        │
  [interrupt: approve?]   [interrupt: edit?]       [interrupt: input?]
        │                       │                        │
  Human: yes/no           Human: edits draft       Human: provides info
        │                       │                        │
  Continue / rollback     Continue with edit       Continue with input
`}</pre>
      </Diagram>

      <H2>Basic Interrupt and Resume</H2>
      <CodeBlock code={`from langgraph.types import interrupt
from langgraph.checkpoint.memory import MemorySaver
from langgraph.graph import StateGraph, START, END

class HITLState(TypedDict):
    messages: Annotated[list, add_messages]
    pending_action: Optional[dict]
    human_approved: Optional[bool]
    human_modification: Optional[str]

def plan_action(state: HITLState) -> dict:
    """Agent plans what it wants to do."""
    response = llm.invoke(state["messages"])
    action = {
        "type": "database_write",
        "query": "DELETE FROM orders WHERE status='old'",
        "description": "Delete old orders from database"
    }
    return {"pending_action": action, "messages": [response]}

def human_approval_node(state: HITLState) -> dict:
    """PAUSE here — wait for human to approve or reject."""
    action = state["pending_action"]
    
    # interrupt() pauses execution and returns control to caller
    # The dict passed here is what the human sees
    human_response = interrupt({
        "message": "Agent wants to perform a database operation. Approve?",
        "action": action,
        "risk": "HIGH — this will delete data permanently",
        "options": {
            "approve": "Execute the action as planned",
            "reject": "Cancel the action",
            "modify": "Modify the action before executing"
        }
    })
    
    # This line only runs AFTER human provides input via graph.invoke()
    return {
        "human_approved": human_response.get("decision") == "approve",
        "human_modification": human_response.get("modification")
    }

def execute_action(state: HITLState) -> dict:
    """Execute only if human approved."""
    if not state.get("human_approved"):
        return {"messages": [AIMessage("Action cancelled by human reviewer.")]}
    
    action = state["pending_action"]
    if mod := state.get("human_modification"):
        action["query"] = mod  # Use modified version
    
    # Execute the approved action
    result = execute_database_query(action["query"])
    return {"messages": [AIMessage(f"Action executed: {result}")]}

def route_after_approval(state: HITLState) -> str:
    return "execute" if state.get("human_approved") else "rejected"

# CRITICAL: Compile with checkpointer — HITL requires persistence
memory = MemorySaver()

builder = StateGraph(HITLState)
builder.add_node("plan", plan_action)
builder.add_node("review", human_approval_node)
builder.add_node("execute", execute_action)
builder.add_node("rejected", lambda s: {"messages": [AIMessage("Rejected.")]})

builder.add_edge(START, "plan")
builder.add_edge("plan", "review")
builder.add_conditional_edges("review", route_after_approval, 
                               {"execute": "execute", "rejected": "rejected"})
builder.add_edge("execute", END)
builder.add_edge("rejected", END)

hitl_graph = builder.compile(checkpointer=memory,
                              interrupt_before=["review"]  # Pause BEFORE review node
)`} />

      <H2>Running HITL Graphs</H2>
      <CodeBlock code={`import asyncio

async def run_hitl():
    config = {"configurable": {"thread_id": "hitl-session-001"}}
    
    # ── Step 1: Run until interrupt ───────────────────────────────────
    result = await hitl_graph.ainvoke(
        {"messages": [HumanMessage("Delete old orders from the database")]},
        config=config
    )
    # Graph pauses at "review" node — result contains state up to pause
    
    # ── Step 2: Inspect what the agent planned ────────────────────────
    snapshot = hitl_graph.get_state(config)
    pending = snapshot.values.get("pending_action")
    print(f"Agent wants to: {pending['description']}")
    print(f"Next node would be: {snapshot.next}")
    
    # ── Step 3: Human makes a decision ───────────────────────────────
    # Simulate: human approves but modifies the query to be safer
    human_decision = {
        "decision": "approve",
        "modification": "DELETE FROM orders WHERE status='old' AND age > 365"
    }
    
    # ── Step 4: Resume with human input ──────────────────────────────
    # Pass None as input — graph resumes from checkpoint
    # The human input is provided via Command(resume=...)
    from langgraph.types import Command
    
    final_result = await hitl_graph.ainvoke(
        Command(resume=human_decision),  # Resume with human response
        config=config
    )
    
    print(final_result["messages"][-1].content)

asyncio.run(run_hitl())`} />

      <H2>Interrupt Before vs After</H2>
      <CodeBlock code={`# interrupt_before: pause BEFORE entering these nodes
# Use for: preview what's about to happen, then approve
graph = builder.compile(
    checkpointer=memory,
    interrupt_before=["tool_executor", "database_writer"]
)

# interrupt_after: pause AFTER these nodes complete
# Use for: review what just happened, then decide to continue
graph = builder.compile(
    checkpointer=memory,
    interrupt_after=["researcher", "planner"]
)

# Dynamic interrupts using interrupt() inside nodes (most flexible)
def smart_interrupt_node(state) -> dict:
    confidence = assess_confidence(state)
    
    # Only interrupt if confidence is low
    if confidence < 0.7:
        human_input = interrupt({
            "reason": "Low confidence — please verify",
            "agent_output": state["draft"],
            "confidence": confidence
        })
        return {"draft": human_input.get("corrected_draft", state["draft"])}
    
    # High confidence → no interrupt, continue automatically
    return {}  # No state changes needed`} />

      <Note type="warn">HITL graphs <strong>require a persistent checkpointer</strong> (not MemorySaver in production — use Redis, PostgreSQL, or LangGraph Platform). Without it, the state is lost when the process restarts while waiting for human input.</Note>
    </div>
  ),

  failures: () => (
    <div>
      <H1>Failure Management</H1>
      <P>Production agents fail. Networks timeout, LLMs hallucinate, tools crash. Robust failure management means the difference between an agent that recovers gracefully and one that silently returns wrong answers.</P>

      <H2>Failure Taxonomy</H2>
      <Diagram title="Types of Failures">
        <pre>{`
  TRANSIENT FAILURES          LOGIC FAILURES           SAFETY FAILURES
  ──────────────────          ──────────────           ──────────────────
  - Network timeouts          - Infinite loops         - Hallucinated tools
  - LLM rate limits           - Wrong agent routing    - Dangerous actions
  - Tool API errors           - Bad structured output  - Out-of-scope requests
  - DB connection drops       - Context overflow       - Prompt injection

  REMEDY: Retry with backoff  REMEDY: Loop counters,   REMEDY: HITL, guardrails,
                              fallback routes           schema validation
`}</pre>
      </Diagram>

      <H2>Retry Logic with Tenacity</H2>
      <CodeBlock code={`from tenacity import retry, stop_after_attempt, wait_exponential, retry_if_exception_type
import openai

@retry(
    stop=stop_after_attempt(3),
    wait=wait_exponential(multiplier=1, min=1, max=10),
    retry=retry_if_exception_type((openai.RateLimitError, openai.APITimeoutError))
)
def resilient_llm_call(messages: list) -> str:
    """LLM call with automatic retry on transient errors."""
    return llm.invoke(messages)

# Wrap in a safe node
def resilient_agent_node(state: AgentState) -> dict:
    try:
        response = resilient_llm_call(state["messages"])
        return {"messages": [response], "last_error": None}
    except Exception as e:
        # After all retries exhausted
        return {
            "last_error": f"LLM unavailable after retries: {str(e)}",
            "messages": [AIMessage("I'm experiencing technical difficulties. Please try again.")]
        }`} />

      <H2>Infinite Loop Prevention</H2>
      <CodeBlock code={`class SafeAgentState(TypedDict):
    messages: Annotated[list, add_messages]
    iteration_count: Annotated[int, lambda a, b: a + b]
    tool_calls_made: Annotated[int, lambda a, b: a + b]
    last_error: Optional[str]
    error_count: Annotated[int, lambda a, b: a + b]

# Constants for safety limits
MAX_ITERATIONS = 20
MAX_TOOL_CALLS = 50
MAX_ERRORS = 5

def safe_router(state: SafeAgentState) -> str:
    """Route with comprehensive safety checks."""
    last_msg = state["messages"][-1]
    
    # Safety check 1: Iteration limit
    if state.get("iteration_count", 0) >= MAX_ITERATIONS:
        print(f"[SAFETY] Max iterations ({MAX_ITERATIONS}) reached")
        return "force_end"
    
    # Safety check 2: Tool call limit
    if state.get("tool_calls_made", 0) >= MAX_TOOL_CALLS:
        print(f"[SAFETY] Max tool calls ({MAX_TOOL_CALLS}) reached")
        return "force_end"
    
    # Safety check 3: Too many consecutive errors
    if state.get("error_count", 0) >= MAX_ERRORS:
        print(f"[SAFETY] Too many errors ({state['error_count']})")
        return "error_recovery"
    
    # Normal routing
    if hasattr(last_msg, "tool_calls") and last_msg.tool_calls:
        return "tools"
    return "end"

def force_end_node(state: SafeAgentState) -> dict:
    """Graceful forced termination."""
    return {
        "messages": [AIMessage(
            f"I've reached the processing limit after "
            f"{state.get('iteration_count', 0)} iterations. "
            f"Here's what I found so far:\\n\\n"
            + get_partial_results(state)
        )]
    }

def error_recovery_node(state: SafeAgentState) -> dict:
    """Try to recover from repeated errors."""
    errors = state.get("last_error", "unknown errors")
    recovery_response = llm.invoke([
        SystemMessage("The agent encountered repeated errors. Provide a helpful response with what's available."),
        HumanMessage(f"Errors encountered: {errors}\\nProvide best partial answer.")
    ])
    return {"messages": [recovery_response], "error_count": -state["error_count"]}  # Reset`} />

      <H2>Fallback Strategies</H2>
      <CodeBlock code={`from langchain_openai import ChatOpenAI
from langchain_anthropic import ChatAnthropic

# LLM cascade: try primary, fall back to secondary, then tertiary
def get_llm_with_fallback(messages: list) -> str:
    providers = [
        ChatOpenAI(model="gpt-4o", temperature=0),
        ChatOpenAI(model="gpt-4o-mini", temperature=0),  # Cheaper fallback
        ChatAnthropic(model="claude-3-haiku-20240307"),   # Different provider
    ]
    
    last_error = None
    for provider in providers:
        try:
            return provider.invoke(messages)
        except Exception as e:
            last_error = e
            print(f"[FALLBACK] Provider failed: {e}, trying next...")
    
    raise RuntimeError(f"All LLM providers failed. Last: {last_error}")

# Tool fallback
@tool
def robust_search(query: str) -> str:
    """Search with multiple fallback sources."""
    sources = [tavily_search, serpapi_search, duckduckgo_search]
    
    for search_fn in sources:
        try:
            result = search_fn(query)
            if result and len(result) > 10:
                return result
        except Exception as e:
            print(f"[FALLBACK] Search source failed: {e}")
    
    return f"Search unavailable. Please verify '{query}' manually."

# Structured output with retry on parse failure
from langchain_core.output_parsers import PydanticOutputParser
from langchain_core.exceptions import OutputParserException

def parse_with_retry(llm_output: str, parser, max_retries: int = 3) -> dict:
    for attempt in range(max_retries):
        try:
            return parser.parse(llm_output)
        except OutputParserException as e:
            if attempt == max_retries - 1:
                return {"error": str(e), "raw": llm_output}
            # Ask LLM to fix the output
            fix_prompt = f"Fix this JSON to match schema:\\n{llm_output}\\nError: {e}"
            llm_output = llm.invoke(fix_prompt).content`} />

      <H2>State Rollback</H2>
      <CodeBlock code={`# LangGraph checkpointing enables rollback to any previous state
async def rollback_to_safe_state(graph, config: dict, steps_back: int = 1):
    """Rollback to a previous checkpoint."""
    # Get all state history
    history = list(graph.get_state_history(config))
    
    if len(history) <= steps_back:
        print("Not enough history to rollback")
        return history[-1] if history else None
    
    # Get the safe state
    safe_state = history[steps_back]
    safe_checkpoint_id = safe_state.config["configurable"]["checkpoint_id"]
    
    print(f"Rolling back to checkpoint: {safe_checkpoint_id}")
    print(f"State had {len(safe_state.values.get('messages', []))} messages")
    
    # Resume from the safe checkpoint
    recovery_config = {
        **config,
        "configurable": {
            **config["configurable"],
            "checkpoint_id": safe_checkpoint_id
        }
    }
    
    return await graph.ainvoke(
        {"messages": [HumanMessage("Let's try a different approach.")]},
        config=recovery_config
    )`} />
    </div>
  ),

  "custom-endpoints": () => (
    <div>
      <H1>Custom OpenAI-Compatible Endpoints</H1>
      <P>LangGraph works with <strong style={{ color: "#c8e6c9" }}>any OpenAI-compatible API</strong> — Ollama, vLLM, LM Studio, Azure OpenAI, Groq, Together AI, Fireworks, and more. You just configure the base URL.</P>

      <H2>OpenAI-Compatible LLM Configuration</H2>
      <CodeBlock code={`from langchain_openai import ChatOpenAI
import os

# ── Ollama (local models) ─────────────────────────────────────────────
ollama_llm = ChatOpenAI(
    model="llama3.1:8b",
    base_url="http://localhost:11434/v1",
    api_key="ollama",  # Required but ignored by Ollama
    temperature=0,
    max_tokens=2000,
)

# ── vLLM (high-performance local serving) ────────────────────────────
vllm_llm = ChatOpenAI(
    model="meta-llama/Llama-3.1-70B-Instruct",
    base_url="http://localhost:8000/v1",
    api_key="vllm-key",
    temperature=0,
)

# ── Azure OpenAI ──────────────────────────────────────────────────────
from langchain_openai import AzureChatOpenAI

azure_llm = AzureChatOpenAI(
    azure_deployment="gpt-4o",
    azure_endpoint=os.environ["AZURE_OPENAI_ENDPOINT"],
    api_key=os.environ["AZURE_OPENAI_API_KEY"],
    api_version="2024-08-01-preview",
    temperature=0,
)

# ── Groq (ultra-fast inference) ───────────────────────────────────────
groq_llm = ChatOpenAI(
    model="llama-3.1-70b-versatile",
    base_url="https://api.groq.com/openai/v1",
    api_key=os.environ["GROQ_API_KEY"],
    temperature=0,
)

# ── Together AI ───────────────────────────────────────────────────────
together_llm = ChatOpenAI(
    model="meta-llama/Llama-3.1-405B-Instruct-Turbo",
    base_url="https://api.together.xyz/v1",
    api_key=os.environ["TOGETHER_API_KEY"],
)

# ── LM Studio (local, GUI) ────────────────────────────────────────────
lm_studio_llm = ChatOpenAI(
    model="local-model",  # Whatever model LM Studio shows
    base_url="http://localhost:1234/v1",
    api_key="lm-studio",
)

# ── Fireworks AI ──────────────────────────────────────────────────────
fireworks_llm = ChatOpenAI(
    model="accounts/fireworks/models/llama-v3p1-70b-instruct",
    base_url="https://api.fireworks.ai/inference/v1",
    api_key=os.environ["FIREWORKS_API_KEY"],
)`} />

      <H2>Runtime Model Switching</H2>
      <CodeBlock code={`from langchain_core.runnables import RunnableConfig

# Configure LLM at runtime — use different models for different tasks
MODEL_REGISTRY = {
    "fast": ChatOpenAI(model="gpt-4o-mini", base_url="https://api.openai.com/v1"),
    "smart": ChatOpenAI(model="gpt-4o", base_url="https://api.openai.com/v1"),
    "local": ChatOpenAI(model="llama3.1:8b", base_url="http://localhost:11434/v1"),
    "cheap": ChatOpenAI(
        model="llama-3.1-70b-versatile",
        base_url="https://api.groq.com/openai/v1",
        api_key=os.environ["GROQ_API_KEY"]
    ),
}

def adaptive_agent(state: AgentState, config: RunnableConfig) -> dict:
    """Choose model based on task complexity and cost config."""
    # Get model preference from runtime config
    model_name = config.get("configurable", {}).get("model", "fast")
    complexity = assess_task_complexity(state["messages"])
    
    # Auto-upgrade model for complex tasks
    if complexity > 0.8 and model_name == "fast":
        model_name = "smart"
        print(f"[MODEL] Upgrading to smart model for complex task")
    
    llm = MODEL_REGISTRY[model_name].bind_tools(tools)
    response = llm.invoke(state["messages"])
    return {"messages": [response]}

# Invoke with model selection
graph.invoke(
    {"messages": [HumanMessage("Quick question: what's 2+2?")]},
    config={"configurable": {"thread_id": "t1", "model": "fast"}}  # Use cheap model
)

graph.invoke(
    {"messages": [HumanMessage("Analyze the geopolitical implications of AI regulation across G20 nations")]},
    config={"configurable": {"thread_id": "t2", "model": "smart"}}  # Use smart model
)`} />

      <H2>OpenAI-Compatible Raw Client</H2>
      <CodeBlock code={`# Using raw OpenAI SDK with custom endpoint (no LangChain wrapper)
from openai import AsyncOpenAI
import json

class CustomLLMNode:
    """Direct OpenAI SDK integration — maximum control."""
    
    def __init__(self, base_url: str, api_key: str, model: str):
        self.client = AsyncOpenAI(base_url=base_url, api_key=api_key)
        self.model = model
    
    async def __call__(self, state: AgentState) -> dict:
        # Convert LangChain messages to OpenAI format
        oai_messages = self._convert_messages(state["messages"])
        
        # Direct API call
        response = await self.client.chat.completions.create(
            model=self.model,
            messages=oai_messages,
            tools=self._get_tool_schemas(),
            temperature=0,
            max_tokens=2000,
        )
        
        # Convert back to LangChain message
        choice = response.choices[0].message
        if choice.tool_calls:
            from langchain_core.messages import AIMessage
            from langchain_core.messages.tool import ToolCall
            msg = AIMessage(
                content=choice.content or "",
                tool_calls=[
                    ToolCall(
                        id=tc.id,
                        name=tc.function.name,
                        args=json.loads(tc.function.arguments)
                    ) for tc in choice.tool_calls
                ]
            )
        else:
            msg = AIMessage(content=choice.content)
        
        return {"messages": [msg]}
    
    def _convert_messages(self, messages):
        result = []
        for m in messages:
            if hasattr(m, 'type'):
                if m.type == "human":
                    result.append({"role": "user", "content": m.content})
                elif m.type == "ai":
                    result.append({"role": "assistant", "content": m.content})
                elif m.type == "system":
                    result.append({"role": "system", "content": m.content})
        return result`} />
    </div>
  ),

  logging: () => (
    <div>
      <H1>Logging & Observability</H1>
      <P>Production agents need <strong style={{ color: "#c8e6c9" }}>full observability</strong> — every LLM call, every prompt sent, every tool invoked, every state transition. LangGraph provides multiple layers for this.</P>

      <H2>LangSmith Integration (Recommended)</H2>
      <CodeBlock code={`# Set environment variables to enable LangSmith tracing
import os
os.environ["LANGCHAIN_TRACING_V2"] = "true"
os.environ["LANGCHAIN_API_KEY"] = "your-langsmith-api-key"
os.environ["LANGCHAIN_PROJECT"] = "my-production-agent"

# That's it! All LangGraph runs are automatically traced.
# LangSmith captures:
# - Every node execution
# - Every LLM call with FULL prompt (system + user messages)
# - Every token used (input + output)
# - Every tool call + result
# - Latency at each step
# - State before and after each node`} />

      <H2>Custom Callback Handler (Full Prompt Capture)</H2>
      <CodeBlock code={`from langchain_core.callbacks import BaseCallbackHandler
from langchain_core.outputs import LLMResult
from datetime import datetime
import json, logging

logger = logging.getLogger("langgraph.agent")

class FullObservabilityHandler(BaseCallbackHandler):
    """Captures EVERYTHING — prompts, completions, tools, timing."""
    
    def __init__(self, log_prompts: bool = True):
        self.log_prompts = log_prompts
        self.call_log = []
        self._start_time = None
    
    # ── LLM Events ──────────────────────────────────────────────────
    def on_llm_start(self, serialized: dict, prompts: list, **kwargs):
        """Called right before LLM receives the prompt."""
        self._start_time = datetime.now()
        
        call_record = {
            "event": "llm_start",
            "timestamp": self._start_time.isoformat(),
            "model": serialized.get("kwargs", {}).get("model_name", "unknown"),
            "run_id": str(kwargs.get("run_id", "")),
        }
        
        if self.log_prompts:
            # THIS IS THE FULL PROMPT — every token sent to the LLM
            call_record["prompts"] = prompts
            logger.info(f"[LLM CALL] Model={call_record['model']}")
            for i, prompt in enumerate(prompts):
                logger.info(f"  Prompt[{i}]:\\n{prompt[:500]}...")
        
        self.call_log.append(call_record)
    
    def on_chat_model_start(self, serialized: dict, messages: list, **kwargs):
        """For chat models — captures individual messages."""
        self._start_time = datetime.now()
        
        formatted_messages = []
        for msg_list in messages:
            for msg in msg_list:
                formatted_messages.append({
                    "role": getattr(msg, "type", "unknown"),
                    "content": msg.content if hasattr(msg, "content") else str(msg),
                })
        
        call_record = {
            "event": "chat_start",
            "timestamp": self._start_time.isoformat(),
            "model": serialized.get("kwargs", {}).get("model_name", "unknown"),
            "messages": formatted_messages,
            "message_count": len(formatted_messages),
            "total_chars": sum(len(m["content"]) for m in formatted_messages),
        }
        
        # Log the complete prompt structure
        logger.info(f"[CHAT CALL] {call_record['model']} — {len(formatted_messages)} messages")
        for msg in formatted_messages:
            logger.info(f"  [{msg['role'].upper()}]: {str(msg['content'])[:300]}...")
        
        self.call_log.append(call_record)
    
    def on_llm_end(self, response: LLMResult, **kwargs):
        """Called when LLM responds — captures full completion."""
        duration = (datetime.now() - self._start_time).total_seconds()
        
        completion_text = ""
        input_tokens = output_tokens = 0
        
        if response.generations:
            gen = response.generations[0][0]
            completion_text = gen.text if hasattr(gen, "text") else str(gen)
        
        if response.llm_output:
            usage = response.llm_output.get("token_usage", {})
            input_tokens = usage.get("prompt_tokens", 0)
            output_tokens = usage.get("completion_tokens", 0)
        
        logger.info(
            f"[LLM DONE] {duration:.2f}s | "
            f"Tokens: {input_tokens}in / {output_tokens}out | "
            f"Response: {completion_text[:200]}..."
        )
        
        self.call_log[-1].update({
            "duration_seconds": duration,
            "completion": completion_text[:500],
            "input_tokens": input_tokens,
            "output_tokens": output_tokens,
        })
    
    # ── Tool Events ──────────────────────────────────────────────────
    def on_tool_start(self, serialized: dict, input_str: str, **kwargs):
        """Called when a tool is invoked."""
        logger.info(f"[TOOL CALL] {serialized.get('name')}: {input_str[:200]}")
        self.call_log.append({
            "event": "tool_start",
            "tool_name": serialized.get("name"),
            "input": input_str,
            "timestamp": datetime.now().isoformat(),
        })
    
    def on_tool_end(self, output: str, **kwargs):
        """Called when tool completes."""
        logger.info(f"[TOOL DONE] Output: {str(output)[:200]}")
        if self.call_log and self.call_log[-1]["event"] == "tool_start":
            self.call_log[-1]["output"] = str(output)[:500]
    
    def on_tool_error(self, error: Exception, **kwargs):
        logger.error(f"[TOOL ERROR] {type(error).__name__}: {error}")
    
    # ── Chain/Node Events ────────────────────────────────────────────
    def on_chain_start(self, serialized: dict, inputs: dict, **kwargs):
        node_name = serialized.get("name", serialized.get("id", ["unknown"])[-1])
        logger.info(f"[NODE START] {node_name}")
    
    def on_chain_end(self, outputs: dict, **kwargs):
        logger.info(f"[NODE DONE] Keys: {list(outputs.keys())}")
    
    def on_chain_error(self, error: Exception, **kwargs):
        logger.error(f"[NODE ERROR] {type(error).__name__}: {error}")
    
    def get_summary(self) -> dict:
        """Get a summary of all calls made."""
        llm_calls = [c for c in self.call_log if "model" in c]
        tool_calls = [c for c in self.call_log if c.get("event") == "tool_start"]
        return {
            "total_llm_calls": len(llm_calls),
            "total_tool_calls": len(tool_calls),
            "total_input_tokens": sum(c.get("input_tokens", 0) for c in llm_calls),
            "total_output_tokens": sum(c.get("output_tokens", 0) for c in llm_calls),
            "models_used": list(set(c.get("model") for c in llm_calls if c.get("model"))),
            "full_log": self.call_log,
        }

# ── Use the handler ───────────────────────────────────────────────────
handler = FullObservabilityHandler(log_prompts=True)

result = graph.invoke(
    {"messages": [HumanMessage("Tell me about quantum computing")]},
    config={
        "configurable": {"thread_id": "t1"},
        "callbacks": [handler]  # Attach handler here
    }
)

# After run — inspect everything
summary = handler.get_summary()
print(json.dumps(summary, indent=2, default=str))`} />

      <H2>Structured Event Logging</H2>
      <CodeBlock code={`# LangGraph also emits events you can stream and log
async def log_all_events(graph, input_state, config):
    """Stream every event from the graph execution."""
    async for event in graph.astream_events(
        input_state, 
        config=config,
        version="v2"
    ):
        kind = event["event"]
        
        if kind == "on_chat_model_start":
            print(f"[{event['name']}] LLM receiving {len(event['data']['input']['messages'])} messages")
            for msg in event['data']['input']['messages']:
                print(f"  → {msg.type}: {msg.content[:100]}...")
        
        elif kind == "on_chat_model_stream":
            # Token-by-token streaming
            chunk = event["data"]["chunk"]
            if hasattr(chunk, "content") and chunk.content:
                print(chunk.content, end="", flush=True)
        
        elif kind == "on_chat_model_end":
            output = event["data"]["output"]
            usage = getattr(output, "usage_metadata", {})
            print(f"\\n[DONE] Tokens: {usage}")
        
        elif kind == "on_tool_start":
            print(f"\\n[TOOL] {event['name']}({event['data']['input']})")
        
        elif kind == "on_tool_end":
            print(f"[TOOL RESULT] {str(event['data']['output'])[:200]}")
        
        elif kind == "on_chain_start":
            # This fires for each node
            if "__pregel_" not in event["name"]:  # Filter internal events
                print(f"\\n{'='*50}")
                print(f"NODE: {event['name']}")`} />

      <H2>Structured Logging to External Systems</H2>
      <CodeBlock code={`import structlog
from opentelemetry import trace
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.exporter.otlp.proto.grpc.trace_exporter import OTLPSpanExporter

# ── Structured logging with structlog ────────────────────────────────
log = structlog.get_logger()

class StructuredLoggingCallback(BaseCallbackHandler):
    def on_chat_model_start(self, serialized, messages, **kwargs):
        log.info(
            "llm_call_started",
            model=serialized.get("kwargs", {}).get("model_name"),
            message_count=sum(len(ml) for ml in messages),
            run_id=str(kwargs.get("run_id", "")),
        )
    
    def on_llm_end(self, response, **kwargs):
        log.info(
            "llm_call_completed",
            tokens=response.llm_output.get("token_usage", {}) if response.llm_output else {},
            run_id=str(kwargs.get("run_id", "")),
        )

# ── OpenTelemetry integration ─────────────────────────────────────────
from opentelemetry.instrumentation.langchain import LangchainInstrumentor

provider = TracerProvider()
provider.add_span_processor(
    SimpleSpanProcessor(OTLPSpanExporter(endpoint="http://jaeger:4317"))
)
trace.set_tracer_provider(provider)

# Instrument LangChain/LangGraph — all calls become OTel spans
LangchainInstrumentor().instrument()`} />
    </div>
  ),

  "structured-output": () => (
    <div>
      <H1>Structured Output Parsing</H1>
      <P>Getting reliably structured data from LLMs is critical for agent state management, tool creation, and API responses. LangGraph provides multiple strategies with increasing robustness.</P>

      <H2>Method 1: with_structured_output (Recommended)</H2>
      <CodeBlock code={`from pydantic import BaseModel, Field
from typing import Optional, List, Literal
from langchain_openai import ChatOpenAI

# ── Define your output schema ─────────────────────────────────────────
class ResearchReport(BaseModel):
    """Structured research output."""
    title: str = Field(..., description="Report title")
    summary: str = Field(..., description="Executive summary (2-3 sentences)")
    key_findings: List[str] = Field(..., description="3-5 key findings", min_length=1)
    confidence: float = Field(..., ge=0.0, le=1.0, description="Confidence 0-1")
    sources: List[str] = Field(default_factory=list, description="Source URLs")
    recommendation: Literal["invest", "hold", "avoid"] = Field(
        ..., description="Investment recommendation"
    )

class AnalysisDecision(BaseModel):
    """Router output — where should the agent go next?"""
    next_step: Literal["research", "write", "review", "done"]
    reasoning: str
    estimated_steps_remaining: int = Field(ge=0, le=20)

# ── Use method ────────────────────────────────────────────────────────
llm = ChatOpenAI(model="gpt-4o", temperature=0)

# OpenAI function calling — most reliable for supported models
structured_llm = llm.with_structured_output(
    ResearchReport,
    method="function_calling",  # or "json_mode"
    include_raw=False,           # True to get raw response too
)

def research_report_node(state: AgentState) -> dict:
    report: ResearchReport = structured_llm.invoke([
        SystemMessage("You are a research analyst. Produce a structured report."),
        HumanMessage(state["messages"][-1].content)
    ])
    
    # report is now a real Python object with type checking!
    print(f"Confidence: {report.confidence}")
    print(f"Recommendation: {report.recommendation}")
    
    return {"final_report": report.model_dump()}

# Include raw for debugging
structured_llm_debug = llm.with_structured_output(
    ResearchReport,
    include_raw=True  # Returns {"raw": AIMessage, "parsed": ResearchReport, "parsing_error": ...}
)`} />

      <H2>Method 2: JSON Mode</H2>
      <CodeBlock code={`# For models without function calling (Ollama, older models)
from langchain_core.output_parsers import JsonOutputParser
from langchain_core.prompts import PromptTemplate

parser = JsonOutputParser(pydantic_object=ResearchReport)

prompt = PromptTemplate(
    template="""You are a research analyst.
    
{format_instructions}

Research this topic and respond with valid JSON only:
{query}""",
    input_variables=["query"],
    partial_variables={"format_instructions": parser.get_format_instructions()}
)

# Chain prompt → llm → parser
research_chain = prompt | llm | parser

def json_research_node(state: AgentState) -> dict:
    result = research_chain.invoke({"query": state["messages"][-1].content})
    return {"final_report": result}`} />

      <H2>Method 3: Instructor Library (Most Robust)</H2>
      <CodeBlock code={`# pip install instructor
import instructor
from openai import AsyncOpenAI
from pydantic import BaseModel, validator

client = instructor.from_openai(AsyncOpenAI())
# Or for custom endpoint:
client = instructor.from_openai(
    AsyncOpenAI(base_url="http://localhost:11434/v1", api_key="ollama"),
    mode=instructor.Mode.JSON  # Force JSON mode for Ollama
)

class ExtractedEntities(BaseModel):
    people: List[str]
    organizations: List[str]
    locations: List[str]
    dates: List[str]
    
    @validator("people", "organizations", each_item=True)
    def clean_entity(cls, v):
        return v.strip().title()

async def extract_entities_node(state: AgentState) -> dict:
    entities = await client.chat.completions.create(
        model="gpt-4o",
        response_model=ExtractedEntities,
        max_retries=3,  # Instructor automatically retries on parse failure!
        messages=[
            {"role": "system", "content": "Extract named entities from the text."},
            {"role": "user", "content": state["messages"][-1].content}
        ]
    )
    return {"extracted_entities": entities.model_dump()}`} />

      <H2>Structured Output in Agent Routing</H2>
      <CodeBlock code={`class SupervisorDecision(BaseModel):
    """Structured routing decision from supervisor."""
    next_agent: Literal["researcher", "coder", "writer", "reviewer", "FINISH"]
    reasoning: str = Field(..., description="Why this agent was chosen")
    task_for_agent: str = Field(..., description="Specific task for the chosen agent")
    priority: Literal["low", "medium", "high"] = "medium"

supervisor_llm = ChatOpenAI(model="gpt-4o").with_structured_output(
    SupervisorDecision,
    method="function_calling"
)

def supervisor_node(state: MultiAgentState) -> dict:
    decision: SupervisorDecision = supervisor_llm.invoke([
        SystemMessage("""You coordinate a team of agents.
        Available: researcher, coder, writer, reviewer, FINISH
        FINISH when the task is complete."""),
        *state["messages"]
    ])
    
    return {
        "next_agent": decision.next_agent,
        "supervisor_instructions": decision.task_for_agent,
        # Clean routing — the Pydantic model validates the next_agent value!
    }

# Using TypedDict for lighter weight
from typing import TypedDict

class RouterDecision(TypedDict):
    next: str
    reason: str

router_llm = llm.with_structured_output(RouterDecision)`} />

      <H2>Handling Parse Failures Gracefully</H2>
      <CodeBlock code={`from langchain_core.output_parsers import PydanticOutputParser
from langchain_core.exceptions import OutputParserException

class RobustStructuredNode:
    """Node that handles structured output with multiple fallback strategies."""
    
    def __init__(self, schema: type, max_attempts: int = 3):
        self.schema = schema
        self.max_attempts = max_attempts
        self.structured_llm = llm.with_structured_output(
            schema, include_raw=True
        )
    
    def __call__(self, state: AgentState) -> dict:
        for attempt in range(self.max_attempts):
            try:
                result = self.structured_llm.invoke(state["messages"])
                
                if result.get("parsing_error"):
                    # Got a parse error — try to fix
                    print(f"Attempt {attempt+1}: Parse error, retrying...")
                    continue
                
                parsed = result["parsed"]
                return {"structured_output": parsed.model_dump()}
                
            except Exception as e:
                if attempt == self.max_attempts - 1:
                    # All attempts failed — return error state
                    return {
                        "structured_output": None,
                        "last_error": f"Structured output failed: {e}"
                    }
                print(f"Attempt {attempt+1} failed: {e}")`} />
    </div>
  ),

  production: () => (
    <div>
      <H1>Production Patterns</H1>
      <P>Moving from prototype to production requires addressing <strong style={{ color: "#c8e6c9" }}>persistence, scalability, security, and reliability</strong>. LangGraph Platform and its open-source primitives provide all of these.</P>

      <H2>Production Stack</H2>
      <Diagram title="Production Architecture">
        <pre>{`
  ┌─────────────────────────────────────────────────────────────┐
  │                     YOUR API LAYER                          │
  │              (FastAPI / Next.js / Django)                   │
  └──────────────────────────┬──────────────────────────────────┘
                             │
  ┌──────────────────────────▼──────────────────────────────────┐
  │                  LANGGRAPH RUNTIME                          │
  │   - Graph compilation & validation                          │
  │   - Concurrent execution management                         │
  │   - Event streaming                                         │
  └──────┬──────────────────┬──────────────────┬───────────────┘
         │                  │                  │
  ┌──────▼──────┐  ┌────────▼──────┐  ┌───────▼──────┐
  │ CHECKPOINTER│  │   LLM APIs    │  │  TOOL SERVERS│
  │             │  │               │  │              │
  │ PostgreSQL  │  │ OpenAI        │  │ Your DBs     │
  │ Redis       │  │ Azure OAI     │  │ External APIs│
  │ MongoDB     │  │ Ollama/vLLM   │  │ Filesystems  │
  └─────────────┘  └───────────────┘  └──────────────┘
`}</pre>
      </Diagram>

      <H2>PostgreSQL Checkpointer</H2>
      <CodeBlock code={`# pip install langgraph-checkpoint-postgres
from langgraph.checkpoint.postgres import PostgresSaver
from langgraph.checkpoint.postgres.aio import AsyncPostgresSaver

# Sync
DB_URI = "postgresql://user:pass@host:5432/dbname"
with PostgresSaver.from_conn_string(DB_URI) as checkpointer:
    checkpointer.setup()  # Creates tables on first run
    graph = builder.compile(checkpointer=checkpointer)

# Async (recommended for production)
async def get_production_graph():
    async with AsyncPostgresSaver.from_conn_string(DB_URI) as checkpointer:
        await checkpointer.setup()
        graph = builder.compile(checkpointer=checkpointer)
        return graph

# Connection pooling for high throughput
from psycopg_pool import AsyncConnectionPool

pool = AsyncConnectionPool(
    conninfo=DB_URI,
    max_size=20,
    kwargs={"autocommit": True, "prepare_threshold": 0}
)
checkpointer = AsyncPostgresSaver(pool)
await checkpointer.setup()
graph = builder.compile(checkpointer=checkpointer)`} />

      <H2>Redis Checkpointer</H2>
      <CodeBlock code={`# pip install langgraph-checkpoint-redis
from langgraph.checkpoint.redis import RedisSaver
from langgraph.checkpoint.redis.aio import AsyncRedisSaver

redis_checkpointer = RedisSaver.from_conn_string("redis://localhost:6379")
# Or with TTL — auto-expire sessions after 24 hours
redis_checkpointer = RedisSaver.from_conn_string(
    "redis://localhost:6379",
    ttl={"default_ttl": 86400}  # seconds
)
graph = builder.compile(checkpointer=redis_checkpointer)`} />

      <H2>FastAPI Integration</H2>
      <CodeBlock code={`from fastapi import FastAPI, HTTPException, BackgroundTasks
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
import asyncio, json, uuid

app = FastAPI()

# Single graph instance per app (compiled once at startup)
@app.on_event("startup")
async def startup():
    app.state.graph = await compile_production_graph()

class ChatRequest(BaseModel):
    message: str
    thread_id: Optional[str] = None
    model: str = "fast"

class ChatResponse(BaseModel):
    thread_id: str
    response: str
    usage: dict

@app.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest):
    thread_id = request.thread_id or str(uuid.uuid4())
    config = {
        "configurable": {
            "thread_id": thread_id,
            "model": request.model,
        }
    }
    
    try:
        result = await app.state.graph.ainvoke(
            {"messages": [HumanMessage(content=request.message)]},
            config=config
        )
        
        return ChatResponse(
            thread_id=thread_id,
            response=result["messages"][-1].content,
            usage={}
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/chat/{thread_id}/stream")
async def stream_chat(thread_id: str, message: str):
    """Server-Sent Events streaming endpoint."""
    config = {"configurable": {"thread_id": thread_id}}
    
    async def event_generator():
        async for event in app.state.graph.astream_events(
            {"messages": [HumanMessage(content=message)]},
            config=config,
            version="v2"
        ):
            if event["event"] == "on_chat_model_stream":
                chunk = event["data"]["chunk"]
                if hasattr(chunk, "content") and chunk.content:
                    yield f"data: {json.dumps({'token': chunk.content})}\\n\\n"
        
        yield f"data: {json.dumps({'done': True})}\\n\\n"
    
    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"}
    )

@app.get("/chat/{thread_id}/history")
async def get_history(thread_id: str):
    """Retrieve full conversation history."""
    config = {"configurable": {"thread_id": thread_id}}
    snapshot = app.state.graph.get_state(config)
    
    messages = snapshot.values.get("messages", [])
    return {
        "thread_id": thread_id,
        "message_count": len(messages),
        "messages": [
            {"role": m.type, "content": m.content}
            for m in messages
        ]
    }`} />
    </div>
  ),

  checkpointing: () => (
    <div>
      <H1>Checkpointing</H1>
      <P>Checkpoints are <strong style={{ color: "#c8e6c9" }}>snapshots of graph state</strong> saved after each node execution. They enable conversation memory, HITL, fault recovery, time travel, and multi-session support.</P>

      <H2>Checkpoint Lifecycle</H2>
      <Diagram title="Checkpoint Flow">
        <pre>{`
  invoke() called
       │
       ▼
  [Load last checkpoint for thread_id]
       │
       ▼
  [Execute node] → [Save checkpoint] → [Execute next node] → ...
                         │
                    Stored in:
                    PostgreSQL / Redis / Memory
                    { thread_id, checkpoint_id, state, parent_id }
`}</pre>
      </Diagram>

      <H2>Time Travel — Replay & Branch</H2>
      <CodeBlock code={`# Inspect full history of a conversation
config = {"configurable": {"thread_id": "session-42"}}
history = list(graph.get_state_history(config))

# Print timeline
for state in history:
    print(f"Checkpoint: {state.config['configurable']['checkpoint_id']}")
    print(f"  Next node: {state.next}")
    print(f"  Messages: {len(state.values.get('messages', []))}")
    print()

# ── Time travel: replay from any checkpoint ──────────────────────────
# Get a specific historical state
past_state = history[3]  # 4 steps ago

# Create config pointing to that checkpoint
time_travel_config = {
    "configurable": {
        "thread_id": "session-42",
        "checkpoint_id": past_state.config["configurable"]["checkpoint_id"]
    }
}

# Resume from the past — creates a NEW branch
result = await graph.ainvoke(
    Command(resume={"new_instruction": "Try a different approach"}),
    config=time_travel_config
)

# ── Fork: create a new thread from a historical state ────────────────
fork_config = {
    "configurable": {
        "thread_id": "session-42-fork-A",  # New thread = new branch
        "checkpoint_id": past_state.config["configurable"]["checkpoint_id"]
    }
}
forked_result = await graph.ainvoke(
    {"messages": [HumanMessage("What if we took a completely different approach?")]},
    config=fork_config
)`} />

      <H2>Custom Checkpointer</H2>
      <CodeBlock code={`from langgraph.checkpoint.base import BaseCheckpointSaver, Checkpoint
from typing import AsyncIterator, Optional
import motor.motor_asyncio  # MongoDB async driver

class MongoDBCheckpointer(BaseCheckpointSaver):
    """Custom checkpointer using MongoDB."""
    
    def __init__(self, connection_string: str, db_name: str = "langgraph"):
        self.client = motor.motor_asyncio.AsyncIOMotorClient(connection_string)
        self.db = self.client[db_name]
        self.collection = self.db.checkpoints
    
    async def aget(self, config: dict) -> Optional[Checkpoint]:
        """Load the most recent checkpoint for this config."""
        thread_id = config["configurable"]["thread_id"]
        checkpoint_id = config["configurable"].get("checkpoint_id")
        
        query = {"thread_id": thread_id}
        if checkpoint_id:
            query["checkpoint_id"] = checkpoint_id
        
        doc = await self.collection.find_one(
            query, sort=[("created_at", -1)]
        )
        return doc["checkpoint"] if doc else None
    
    async def aput(self, config: dict, checkpoint: Checkpoint, 
                   metadata: dict, new_versions: dict) -> dict:
        """Save a checkpoint."""
        thread_id = config["configurable"]["thread_id"]
        
        await self.collection.insert_one({
            "thread_id": thread_id,
            "checkpoint_id": checkpoint["id"],
            "checkpoint": checkpoint,
            "metadata": metadata,
            "created_at": datetime.utcnow()
        })
        
        return {**config, "configurable": {
            **config["configurable"],
            "checkpoint_id": checkpoint["id"]
        }}`} />
    </div>
  ),

  streaming: () => (
    <div>
      <H1>Streaming</H1>
      <P>LangGraph supports multiple streaming modes for real-time user feedback. Choose based on what granularity your UI needs.</P>

      <H2>Streaming Modes</H2>
      <CodeBlock code={`# ── Mode 1: stream values ─────────────────────────────────────────
# Streams the complete state after EACH node executes
async for state_update in graph.astream(
    {"messages": [HumanMessage("What is AI?")]},
    config=config,
    stream_mode="values"
):
    # state_update is the FULL state at this point
    last_msg = state_update["messages"][-1]
    print(f"State update: {last_msg.content[:100]}")

# ── Mode 2: stream updates ────────────────────────────────────────
# Streams only the DELTA (what changed) after each node
async for node_name, updates in graph.astream(
    {"messages": [HumanMessage("What is AI?")]},
    config=config,
    stream_mode="updates"
):
    print(f"Node '{node_name}' changed: {list(updates.keys())}")

# ── Mode 3: stream events (most granular) ────────────────────────
# Streams individual token-level events
async for event in graph.astream_events(
    {"messages": [HumanMessage("What is AI?")]},
    config=config,
    version="v2",
    include_names=["agent"],  # Only from specific nodes
):
    if event["event"] == "on_chat_model_stream":
        token = event["data"]["chunk"].content
        print(token, end="", flush=True)

# ── Mode 4: stream multiple simultaneously ────────────────────────
async for data in graph.astream(
    input_state, config=config,
    stream_mode=["values", "updates"]  # Both at once!
):
    mode, payload = data
    if mode == "values":
        print(f"[VALUES] {len(payload.get('messages', []))} messages")
    elif mode == "updates":
        print(f"[UPDATES] {list(payload.keys())}")`} />

      <H2>Token Streaming to Frontend</H2>
      <CodeBlock code={`# FastAPI + SSE for real-time token streaming
from fastapi.responses import StreamingResponse
import json

async def stream_tokens(message: str, thread_id: str):
    config = {"configurable": {"thread_id": thread_id}}
    
    async def generate():
        try:
            async for event in graph.astream_events(
                {"messages": [HumanMessage(message)]},
                config=config,
                version="v2",
            ):
                event_type = event["event"]
                
                # Token from LLM
                if event_type == "on_chat_model_stream":
                    chunk = event["data"]["chunk"]
                    if chunk.content:
                        yield f"data: {json.dumps({'type': 'token', 'content': chunk.content})}\\n\\n"
                
                # Tool being called
                elif event_type == "on_tool_start":
                    yield f"data: {json.dumps({'type': 'tool_start', 'name': event['name']})}\\n\\n"
                
                # Tool completed
                elif event_type == "on_tool_end":
                    yield f"data: {json.dumps({'type': 'tool_done', 'name': event['name']})}\\n\\n"
                
                # Node transition
                elif event_type == "on_chain_start" and "langgraph_node" in str(event.get("tags", [])):
                    yield f"data: {json.dumps({'type': 'node', 'name': event['name']})}\\n\\n"
            
            yield f"data: {json.dumps({'type': 'done'})}\\n\\n"
        
        except Exception as e:
            yield f"data: {json.dumps({'type': 'error', 'message': str(e)})}\\n\\n"
    
    return StreamingResponse(generate(), media_type="text/event-stream")`} />
    </div>
  ),

  subgraphs: () => (
    <div>
      <H1>Subgraphs</H1>
      <P>Subgraphs let you embed one graph inside another as a node. This enables <strong style={{ color: "#c8e6c9" }}>modular agent design, team composition, and clean separation</strong> of complex subsystems.</P>

      <H2>Embedding a Subgraph</H2>
      <CodeBlock code={`# ── Build a specialized subgraph ────────────────────────────────────
class ResearchSubgraphState(TypedDict):
    query: str
    search_results: Annotated[list, operator.add]
    synthesized_research: Optional[str]
    messages: Annotated[list, add_messages]

def build_research_subgraph():
    def search_node(state):
        results = [web_search.invoke({"query": state["query"]})]
        return {"search_results": results}
    
    def synthesize_node(state):
        summary = llm.invoke([
            SystemMessage("Synthesize these search results into a coherent summary."),
            HumanMessage("\\n\\n".join(state["search_results"]))
        ])
        return {"synthesized_research": summary.content}
    
    sg = StateGraph(ResearchSubgraphState)
    sg.add_node("search", search_node)
    sg.add_node("synthesize", synthesize_node)
    sg.add_edge(START, "search")
    sg.add_edge("search", "synthesize")
    sg.add_edge("synthesize", END)
    return sg.compile()

research_subgraph = build_research_subgraph()

# ── Use subgraph as a node in parent graph ───────────────────────────
class ParentState(TypedDict):
    task: str
    research: Optional[str]  # Will receive subgraph output
    messages: Annotated[list, add_messages]

def prepare_research_input(state: ParentState) -> ResearchSubgraphState:
    """Transform parent state → subgraph input state."""
    return {
        "query": state["task"],
        "search_results": [],
        "synthesized_research": None,
        "messages": state["messages"]
    }

def extract_research_output(subgraph_output: ResearchSubgraphState) -> dict:
    """Transform subgraph output → parent state update."""
    return {"research": subgraph_output["synthesized_research"]}

parent = StateGraph(ParentState)

# Option A: Direct embedding (state schemas must be compatible or use transforms)
parent.add_node("research", research_subgraph)

# Option B: Wrapper node with state transforms
def research_wrapper_node(state: ParentState) -> dict:
    """Wrapper handles state schema mismatch."""
    subgraph_input = {
        "query": state["task"],
        "search_results": [],
        "synthesized_research": None,
        "messages": state["messages"]
    }
    result = research_subgraph.invoke(subgraph_input)
    return {"research": result["synthesized_research"]}

parent.add_node("research", research_wrapper_node)
parent.add_edge(START, "research")
parent.add_edge("research", END)`} />

      <H2>Subgraph State Isolation</H2>
      <CodeBlock code={`# Subgraphs have ISOLATED state — internal state doesn't leak to parent
# Only explicitly mapped fields cross the boundary

# Parent only sees what the subgraph node returns
# Subgraph can have its own:
# - Different checkpointer
# - Private working memory
# - Internal loops and retry logic

# Nested subgraph example
def build_deep_research_subgraph():
    """Subgraph that itself uses another subgraph."""
    
    # Inner subgraph: single source search
    single_search = build_single_search_subgraph()
    
    # Outer subgraph: parallel multi-source search
    class MultiSearchState(TypedDict):
        query: str
        results: Annotated[list, operator.add]
    
    def route_to_sources(state):
        """Fan-out to multiple search sources."""
        return [
            Send("search_arxiv", {"query": state["query"]}),
            Send("search_web", {"query": state["query"]}),
            Send("search_news", {"query": state["query"]}),
        ]
    
    sg = StateGraph(MultiSearchState)
    sg.add_node("search_arxiv", lambda s: {"results": [search_arxiv(s["query"])]})
    sg.add_node("search_web", lambda s: {"results": [search_web(s["query"])]})
    sg.add_node("search_news", lambda s: {"results": [search_news(s["query"])]})
    sg.add_node("aggregate", lambda s: s)  # Results already in state via reducer
    
    sg.add_conditional_edges(START, route_to_sources)
    sg.add_edge("search_arxiv", "aggregate")
    sg.add_edge("search_web", "aggregate")
    sg.add_edge("search_news", "aggregate")
    sg.add_edge("aggregate", END)
    
    return sg.compile()`} />

      <Note type="tip">Subgraphs are the key to <strong>scalable multi-agent architecture</strong>. Each agent team can be its own subgraph with isolated state, independent testing, and clean interfaces. Compose them into larger systems by embedding them as nodes.</Note>
    </div>
  ),
};

// ─── MAIN APP ────────────────────────────────────────────────────────────────

export default function LangGraphGuide() {
  const [active, setActive] = useState("intro");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const contentRef = useRef(null);

  // Detect mobile and set sidebar default
  useEffect(() => {
    const checkMobile = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      setSidebarOpen(!mobile); // open by default on desktop, closed on mobile
    };
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  // Scroll to top on section change
  useEffect(() => {
    if (contentRef.current) {
      contentRef.current.scrollTo({ top: 0, behavior: "smooth" });
    }
    // Auto-close sidebar on mobile after selecting a section
    if (isMobile) setSidebarOpen(false);
  }, [active]);

  const ActiveSection = sections[active];
  const idx = SECTIONS.findIndex(s => s.id === active);
  const prev = SECTIONS[idx - 1];
  const next = SECTIONS[idx + 1];

  return (
    <div style={{
      display: "flex",
      position: "fixed",
      top: 0, left: 0,
      width: "100vw", height: "100vh",
      background: "#030a03",
      fontFamily: "'Crimson Pro', Georgia, serif",
      overflow: "hidden",
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Crimson+Pro:ital,wght@0,300;0,400;0,600;1,300&family=DM+Serif+Display&family=Fira+Code:wght@400;500&display=swap');

        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

        ::-webkit-scrollbar { width: 4px; height: 4px; }
        ::-webkit-scrollbar-track { background: #050f05; }
        ::-webkit-scrollbar-thumb { background: #1e3a1e; border-radius: 3px; }
        ::-webkit-scrollbar-thumb:hover { background: #2d5a2d; }

        strong { color: #c8e6c9; }
        code {
          font-family: 'Fira Code', monospace;
          background: #0f1a0f;
          border: 1px solid #1e2a1e;
          padding: 1px 6px;
          border-radius: 3px;
          color: #81c784;
          font-size: 0.85em;
          word-break: break-all;
        }
        em { color: #a5d6a7; font-style: italic; }

        /* Mobile nav button tap highlight */
        .nav-btn { -webkit-tap-highlight-color: transparent; }
        .nav-btn:active { background: #0f2a0f !important; }

        /* Prevent pre overflow breaking layout on mobile */
        pre { white-space: pre; overflow-x: auto; -webkit-overflow-scrolling: touch; }
      `}</style>

      {/* ── OVERLAY (mobile) ── */}
      {isMobile && sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          style={{
            position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)",
            zIndex: 40, backdropFilter: "blur(2px)",
          }}
        />
      )}

      {/* ── SIDEBAR ── */}
      <div style={{
        position: isMobile ? "fixed" : "relative",
        top: 0, left: 0,
        zIndex: isMobile ? 50 : "auto",
        width: "270px",
        height: "100%",
        background: "#050f05",
        borderRight: "1px solid #0f2a0f",
        display: "flex",
        flexDirection: "column",
        transform: sidebarOpen ? "translateX(0)" : "translateX(-270px)",
        transition: "transform 0.28s cubic-bezier(0.4,0,0.2,1)",
        willChange: "transform",
        flexShrink: 0,
        overflowY: "auto",
        overflowX: "hidden",
      }}>
        {/* Logo */}
        <div style={{
          padding: "20px 18px 14px",
          borderBottom: "1px solid #0f2a0f",
          display: "flex", alignItems: "flex-start", justifyContent: "space-between",
        }}>
          <div>
            <div style={{ color: "#3a8a4a", fontSize: "10px", letterSpacing: "0.22em",
              marginBottom: "3px", fontFamily: "monospace" }}>COMPLETE GUIDE</div>
            <div style={{ color: "#e8f5e9", fontSize: "19px",
              fontFamily: "'DM Serif Display', Georgia", letterSpacing: "-0.02em" }}>LangGraph</div>
            <div style={{ color: "#4a7c59", fontSize: "11.5px", marginTop: "2px" }}>AI Agent Architecture</div>
          </div>
          {/* Close button — mobile only */}
          {isMobile && (
            <button onClick={() => setSidebarOpen(false)} style={{
              background: "none", border: "none", color: "#3a6a3a",
              fontSize: "20px", cursor: "pointer", padding: "0 4px", lineHeight: 1,
              marginTop: "2px",
            }}>✕</button>
          )}
        </div>

        {/* Nav */}
        <nav style={{ padding: "10px 0", flex: 1, overflowY: "auto" }}>
          {SECTIONS.map((sec) => (
            <button
              key={sec.id}
              className="nav-btn"
              onClick={() => setActive(sec.id)}
              style={{
                display: "flex", alignItems: "center", gap: "10px",
                width: "100%",
                padding: sec.level === 1 ? "8px 18px 8px 34px" : "9px 18px",
                background: active === sec.id ? "#0a1f0a" : "none",
                border: "none",
                borderLeft: active === sec.id ? "2px solid #4a9a5a" : "2px solid transparent",
                color: active === sec.id ? "#81c784" : sec.level === 1 ? "#4a6a4a" : "#5a8a5a",
                cursor: "pointer", textAlign: "left",
                fontSize: sec.level === 1 ? "13px" : "13.5px",
                fontFamily: "'Crimson Pro', Georgia", letterSpacing: "0.01em",
                transition: "background 0.12s, color 0.12s",
                whiteSpace: "nowrap",
                minHeight: "36px",
              }}
            >
              <span style={{ fontSize: "7px", opacity: 0.6, flexShrink: 0 }}>{sec.icon}</span>
              {sec.label}
            </button>
          ))}
        </nav>

        <div style={{ padding: "14px 18px", borderTop: "1px solid #0f2a0f", flexShrink: 0 }}>
          <div style={{ color: "#2a4a2a", fontSize: "10px", fontFamily: "monospace" }}>
            v0.2 • Python 3.11+
          </div>
        </div>
      </div>

      {/* ── MAIN AREA ── */}
      <div style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        minWidth: 0, // prevent flex child from overflowing
      }}>

        {/* ── HEADER ── */}
        <div style={{
          display: "flex", alignItems: "center", gap: "10px",
          padding: isMobile ? "10px 14px" : "10px 24px",
          background: "#050f05",
          borderBottom: "1px solid #0f2a0f",
          minHeight: "46px",
          flexShrink: 0,
          zIndex: 10,
        }}>
          {/* Hamburger */}
          <button
            onClick={() => setSidebarOpen(o => !o)}
            style={{
              background: "none", border: "1px solid #1a3a1a", color: "#4a8c5a",
              width: "32px", height: "32px", borderRadius: "5px", cursor: "pointer",
              fontSize: "16px", display: "flex", alignItems: "center", justifyContent: "center",
              flexShrink: 0, WebkitTapHighlightColor: "transparent",
            }}
          >≡</button>

          <div style={{
            color: "#2a5a2a", fontSize: "11px", fontFamily: "monospace",
            display: isMobile ? "none" : "block",
          }}>langgraph.guide</div>

          {/* Current section title on mobile */}
          {isMobile && (
            <div style={{
              color: "#5a9a6a", fontSize: "13px", fontFamily: "'Crimson Pro', Georgia",
              overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1,
            }}>
              {SECTIONS.find(s => s.id === active)?.label}
            </div>
          )}

          <div style={{ flex: 1 }} />

          {/* Tags — hidden on small mobile */}
          <div style={{
            display: "flex", gap: "6px",
            visibility: isMobile ? "hidden" : "visible",
          }}>
            {["beginner", "intermediate", "production"].map((t, i) => (
              <div key={t} style={{
                padding: "2px 9px", borderRadius: "20px", fontSize: "10px",
                background: ["#0a2a0a", "#0a1a2a", "#1a0a2a"][i],
                border: `1px solid ${["#1a4a1a", "#1a2a4a", "#3a1a4a"][i]}`,
                color: ["#4a9a4a", "#4a7ab4", "#9a4ab4"][i],
                fontFamily: "monospace", letterSpacing: "0.05em", whiteSpace: "nowrap",
              }}>{t}</div>
            ))}
          </div>
        </div>

        {/* ── CONTENT ── */}
        <div
          ref={contentRef}
          style={{
            flex: 1,
            overflowY: "auto",
            overflowX: "hidden",
            WebkitOverflowScrolling: "touch",
            padding: isMobile ? "24px 16px" : "40px 52px",
            width: "100%",
            maxWidth: "900px",
            margin: "0 auto",
          }}
        >
          {ActiveSection ? <ActiveSection /> : (
            <div style={{ color: "#4a7c59", padding: "40px", textAlign: "center" }}>
              Section coming soon...
            </div>
          )}

          {/* ── PREV / NEXT FOOTER NAV ── */}
          <div style={{
            display: "flex",
            justifyContent: "space-between",
            gap: "12px",
            marginTop: "52px",
            paddingTop: "20px",
            borderTop: "1px solid #0f2a0f",
            flexWrap: "wrap",
          }}>
            {prev ? (
              <button onClick={() => setActive(prev.id)} style={{
                background: "none", border: "1px solid #1e3a1e", color: "#5a8c6a",
                padding: isMobile ? "10px 14px" : "10px 18px",
                borderRadius: "6px", cursor: "pointer",
                fontSize: isMobile ? "12px" : "13px",
                fontFamily: "'Crimson Pro', Georgia",
                flex: isMobile ? "1 1 0" : "0 0 auto",
                textAlign: "center",
                WebkitTapHighlightColor: "transparent",
              }}>← {prev.label}</button>
            ) : <div />}
            {next && (
              <button onClick={() => setActive(next.id)} style={{
                background: "#0a1f0a", border: "1px solid #2a5a2a", color: "#81c784",
                padding: isMobile ? "10px 14px" : "10px 18px",
                borderRadius: "6px", cursor: "pointer",
                fontSize: isMobile ? "12px" : "13px",
                fontFamily: "'Crimson Pro', Georgia",
                flex: isMobile ? "1 1 0" : "0 0 auto",
                textAlign: "center",
                WebkitTapHighlightColor: "transparent",
              }}>{next.label} →</button>
            )}
          </div>
          <div style={{ height: "48px" }} />
        </div>
      </div>
    </div>
  );
}