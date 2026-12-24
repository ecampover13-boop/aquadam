---- MODULE GateControl_TTrace_1798152685 ----
EXTENDS Sequences, TLCExt, GateControl_TEConstants, Toolbox, GateControl, Naturals, TLC

_expression ==
    LET GateControl_TEExpression == INSTANCE GateControl_TEExpression
    IN GateControl_TEExpression!expression
----

_trace ==
    LET GateControl_TETrace == INSTANCE GateControl_TETrace
    IN GateControl_TETrace!trace
----

_prop ==
    ~(([]<>(
            aut = (<<NADIE, u1>>)
            /\
            st = (<<"CANCELADA", "EN_EJECUCION">>)
            /\
            sol = (<<u2, u2>>)
            /\
            sim = (<<-1, 1>>)
            /\
            ant = (<<0, 0>>)
            /\
            obj = (<<20, 20>>)
            /\
            gate = (<<g1, g1>>)
            /\
            evac = (FALSE)
            /\
            ejec = (<<-1, 2>>)
            /\
            apertura = ((g1 :> 0))
            /\
            estadoC = ((g1 :> "EN_MANIOBRA"))
    ))/\([]<>(
            aut = (<<NADIE, u1>>)
            /\
            st = (<<"CANCELADA", "EN_EJECUCION">>)
            /\
            sol = (<<u2, u2>>)
            /\
            sim = (<<-1, 1>>)
            /\
            ant = (<<0, 0>>)
            /\
            obj = (<<20, 20>>)
            /\
            gate = (<<g1, g1>>)
            /\
            evac = (TRUE)
            /\
            ejec = (<<-1, 2>>)
            /\
            apertura = ((g1 :> 0))
            /\
            estadoC = ((g1 :> "EN_MANIOBRA"))
    )))
----

_init ==
    /\ aut = _TETrace[1].aut
    /\ evac = _TETrace[1].evac
    /\ sim = _TETrace[1].sim
    /\ apertura = _TETrace[1].apertura
    /\ estadoC = _TETrace[1].estadoC
    /\ ejec = _TETrace[1].ejec
    /\ ant = _TETrace[1].ant
    /\ st = _TETrace[1].st
    /\ gate = _TETrace[1].gate
    /\ obj = _TETrace[1].obj
    /\ sol = _TETrace[1].sol
----

_next ==
    /\ \E i,j \in DOMAIN _TETrace:
        /\ \/ /\ j = i + 1
              /\ i = TLCGet("level")
           \/ /\ i = _TTraceLassoEnd
              /\ j = _TTraceLassoStart
        /\ aut  = _TETrace[i].aut
        /\ aut' = _TETrace[j].aut
        /\ evac  = _TETrace[i].evac
        /\ evac' = _TETrace[j].evac
        /\ sim  = _TETrace[i].sim
        /\ sim' = _TETrace[j].sim
        /\ apertura  = _TETrace[i].apertura
        /\ apertura' = _TETrace[j].apertura
        /\ estadoC  = _TETrace[i].estadoC
        /\ estadoC' = _TETrace[j].estadoC
        /\ ejec  = _TETrace[i].ejec
        /\ ejec' = _TETrace[j].ejec
        /\ ant  = _TETrace[i].ant
        /\ ant' = _TETrace[j].ant
        /\ st  = _TETrace[i].st
        /\ st' = _TETrace[j].st
        /\ gate  = _TETrace[i].gate
        /\ gate' = _TETrace[j].gate
        /\ obj  = _TETrace[i].obj
        /\ obj' = _TETrace[j].obj
        /\ sol  = _TETrace[i].sol
        /\ sol' = _TETrace[j].sol

\* Uncomment the ASSUME below to write the states of the error trace
\* to the given file in Json format. Note that you can pass any tuple
\* to `JsonSerialize`. For example, a sub-sequence of _TETrace.
    \* ASSUME
    \*     LET J == INSTANCE Json
    \*         IN J!JsonSerialize("GateControl_TTrace_1798152685.json", _TETrace)


_view ==
    <<aut, evac, sim, apertura, estadoC, ejec, ant, st, gate, obj, sol, IF TLCGet("level") = _TTraceLassoEnd + 1 THEN _TTraceLassoStart ELSE TLCGet("level")>>
=============================================================================

 Note that you can extract this module `GateControl_TEExpression`
  to a dedicated file to reuse `expression` (the module in the 
  dedicated `GateControl_TEExpression.tla` file takes precedence 
  over the module `GateControl_TEExpression` below).

---- MODULE GateControl_TEExpression ----
EXTENDS Sequences, TLCExt, GateControl_TEConstants, Toolbox, GateControl, Naturals, TLC

expression == 
    [
        \* To hide variables of the `GateControl` spec from the error trace,
        \* remove the variables below.  The trace will be written in the order
        \* of the fields of this record.
        aut |-> aut
        ,evac |-> evac
        ,sim |-> sim
        ,apertura |-> apertura
        ,estadoC |-> estadoC
        ,ejec |-> ejec
        ,ant |-> ant
        ,st |-> st
        ,gate |-> gate
        ,obj |-> obj
        ,sol |-> sol
        
        \* Put additional constant-, state-, and action-level expressions here:
        \* ,_stateNumber |-> _TEPosition
        \* ,_autUnchanged |-> aut = aut'
        
        \* Format the `aut` variable as Json value.
        \* ,_autJson |->
        \*     LET J == INSTANCE Json
        \*     IN J!ToJson(aut)
        
        \* Lastly, you may build expressions over arbitrary sets of states by
        \* leveraging the _TETrace operator.  For example, this is how to
        \* count the number of times a spec variable changed up to the current
        \* state in the trace.
        \* ,_autModCount |->
        \*     LET F[s \in DOMAIN _TETrace] ==
        \*         IF s = 1 THEN 0
        \*         ELSE IF _TETrace[s].aut # _TETrace[s-1].aut
        \*             THEN 1 + F[s-1] ELSE F[s-1]
        \*     IN F[_TEPosition - 1]
    ]

=============================================================================



Parsing and semantic processing can take forever if the trace below is long.
 In this case, it is advised to uncomment the module below to deserialize the
 trace from a generated binary file.

\*
\*---- MODULE GateControl_TETrace ----
\*EXTENDS IOUtils, GateControl_TEConstants, GateControl, TLC
\*
\*trace == IODeserialize("GateControl_TTrace_1798152685.bin", TRUE)
\*
\*=============================================================================
\*

---- MODULE GateControl_TETrace ----
EXTENDS GateControl_TEConstants, GateControl, TLC

trace == 
    <<
    ([aut |-> <<NADIE, NADIE>>,st |-> <<"NINGUNA", "NINGUNA">>,sol |-> <<u1, u1>>,sim |-> <<-1, -1>>,ant |-> <<0, 0>>,obj |-> <<0, 0>>,gate |-> <<g1, g1>>,evac |-> TRUE,ejec |-> <<-1, -1>>,apertura |-> (g1 :> 0),estadoC |-> (g1 :> "OPERATIVA")]),
    ([aut |-> <<NADIE, NADIE>>,st |-> <<"SOLICITADA", "NINGUNA">>,sol |-> <<u2, u1>>,sim |-> <<-1, -1>>,ant |-> <<0, 0>>,obj |-> <<20, 0>>,gate |-> <<g1, g1>>,evac |-> TRUE,ejec |-> <<-1, -1>>,apertura |-> (g1 :> 0),estadoC |-> (g1 :> "OPERATIVA")]),
    ([aut |-> <<NADIE, NADIE>>,st |-> <<"CANCELADA", "NINGUNA">>,sol |-> <<u2, u1>>,sim |-> <<-1, -1>>,ant |-> <<0, 0>>,obj |-> <<20, 0>>,gate |-> <<g1, g1>>,evac |-> TRUE,ejec |-> <<-1, -1>>,apertura |-> (g1 :> 0),estadoC |-> (g1 :> "OPERATIVA")]),
    ([aut |-> <<NADIE, NADIE>>,st |-> <<"CANCELADA", "SOLICITADA">>,sol |-> <<u2, u2>>,sim |-> <<-1, -1>>,ant |-> <<0, 0>>,obj |-> <<20, 20>>,gate |-> <<g1, g1>>,evac |-> TRUE,ejec |-> <<-1, -1>>,apertura |-> (g1 :> 0),estadoC |-> (g1 :> "OPERATIVA")]),
    ([aut |-> <<NADIE, NADIE>>,st |-> <<"CANCELADA", "SIMULADA">>,sol |-> <<u2, u2>>,sim |-> <<-1, 0>>,ant |-> <<0, 0>>,obj |-> <<20, 20>>,gate |-> <<g1, g1>>,evac |-> TRUE,ejec |-> <<-1, -1>>,apertura |-> (g1 :> 0),estadoC |-> (g1 :> "OPERATIVA")]),
    ([aut |-> <<NADIE, NADIE>>,st |-> <<"CANCELADA", "SIMULADA">>,sol |-> <<u2, u2>>,sim |-> <<-1, 1>>,ant |-> <<0, 0>>,obj |-> <<20, 20>>,gate |-> <<g1, g1>>,evac |-> TRUE,ejec |-> <<-1, -1>>,apertura |-> (g1 :> 0),estadoC |-> (g1 :> "OPERATIVA")]),
    ([aut |-> <<NADIE, u1>>,st |-> <<"CANCELADA", "AUTORIZADA">>,sol |-> <<u2, u2>>,sim |-> <<-1, 1>>,ant |-> <<0, 0>>,obj |-> <<20, 20>>,gate |-> <<g1, g1>>,evac |-> TRUE,ejec |-> <<-1, -1>>,apertura |-> (g1 :> 0),estadoC |-> (g1 :> "OPERATIVA")]),
    ([aut |-> <<NADIE, u1>>,st |-> <<"CANCELADA", "EN_EJECUCION">>,sol |-> <<u2, u2>>,sim |-> <<-1, 1>>,ant |-> <<0, 0>>,obj |-> <<20, 20>>,gate |-> <<g1, g1>>,evac |-> TRUE,ejec |-> <<-1, 0>>,apertura |-> (g1 :> 0),estadoC |-> (g1 :> "EN_MANIOBRA")]),
    ([aut |-> <<NADIE, u1>>,st |-> <<"CANCELADA", "EN_EJECUCION">>,sol |-> <<u2, u2>>,sim |-> <<-1, 1>>,ant |-> <<0, 0>>,obj |-> <<20, 20>>,gate |-> <<g1, g1>>,evac |-> TRUE,ejec |-> <<-1, 1>>,apertura |-> (g1 :> 0),estadoC |-> (g1 :> "EN_MANIOBRA")]),
    ([aut |-> <<NADIE, u1>>,st |-> <<"CANCELADA", "EN_EJECUCION">>,sol |-> <<u2, u2>>,sim |-> <<-1, 1>>,ant |-> <<0, 0>>,obj |-> <<20, 20>>,gate |-> <<g1, g1>>,evac |-> TRUE,ejec |-> <<-1, 2>>,apertura |-> (g1 :> 0),estadoC |-> (g1 :> "EN_MANIOBRA")]),
    ([aut |-> <<NADIE, u1>>,st |-> <<"CANCELADA", "EN_EJECUCION">>,sol |-> <<u2, u2>>,sim |-> <<-1, 1>>,ant |-> <<0, 0>>,obj |-> <<20, 20>>,gate |-> <<g1, g1>>,evac |-> FALSE,ejec |-> <<-1, 2>>,apertura |-> (g1 :> 0),estadoC |-> (g1 :> "EN_MANIOBRA")])
    >>
----


=============================================================================

---- MODULE GateControl_TEConstants ----
EXTENDS GateControl

CONSTANTS g1, u1, u2, _TTraceLassoStart, _TTraceLassoEnd

=============================================================================

---- CONFIG GateControl_TTrace_1798152685 ----
CONSTANTS
    Gates = { g1 }
    Users = { u1 , u2 }
    Ids = { 1 , 2 }
    Ap = { 0 , 20 , 40 , 60 , 100 }
    NADIE = NADIE
    LIM = 40
    PASO = 20
    VIG = 2
    ACK = 2
    CAP = 2
    VERIFICA_AL_EJECUTAR = TRUE
    EXIGE_SEGREGACION = TRUE
    EXIGE_VIGENCIA = TRUE
    u1 = u1
    g1 = g1
    NADIE = NADIE
    u2 = u2
_TTraceLassoStart = 10
_TTraceLassoEnd = 11

PROPERTY
    _prop

CHECK_DEADLOCK
    \* CHECK_DEADLOCK off because of PROPERTY or INVARIANT above.
    FALSE

INIT
    _init

NEXT
    _next

VIEW
    _view

CONSTANT
    _TETrace <- _trace

ALIAS
    _expression
=============================================================================
\* Generated on Thu Dec 24 17:51:31 GMT-05:00 2026