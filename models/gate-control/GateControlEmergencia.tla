------------------------- MODULE GateControlEmergencia -------------------------
(***************************************************************************)
(* Incidente obligatorio REQ-C02: apertura de emergencia al 80 %.          *)
(* Elemento de configuración CI-MOD-01.                                    *)
(*                                                                         *)
(* Extiende GateControl (la línea base LB-1) SIN modificarlo. Añade:       *)
(*   emerg    emergencia estructural declarada (cambia por su cuenta);     *)
(*   emI[i]   la maniobra i se solicitó como maniobra de emergencia.       *)
(* Una maniobra de emergencia puede superar LIM = 40 % sin evacuación      *)
(* confirmada, hasta TOPE = 80 %. Mantiene RN-06 (dos personas), RN-05     *)
(* (simulación vigente), RN-03, RN-13 y RN-14. El paso máximo RN-04 es     *)
(* PASO_EMERG: igual a PASO si no se cambia nada, mayor si se decide       *)
(* relajarlo (ver docs/05-modelo-formal/incidente-req-c02.md).             *)
(***************************************************************************)
EXTENDS GateControl

CONSTANTS
    TOPE,           \* REQ-C02: apertura máxima sin evacuación en emergencia (80)
    PASO_EMERG,     \* paso máximo de una maniobra de emergencia
    EXIGE_TOPE,     \* FALSE elimina el tope de 80 (mutante)
    EXIGE_DECLARADA \* FALSE no vuelve a comprobar que la emergencia siga declarada (mutante)

VARIABLES emerg, emI
varsE == <<vars, emerg, emI>>

PasoOkE(a, o) == o # a /\ Abs(o - a) =< PASO_EMERG

\* SEGURA revisada: la regla de REQ-C01 más la excepción acotada de REQ-C02.
SeguraE(i) ==
    \/ ~Supera(obj[i])
    \/ evac
    \/ (emI[i] /\ (~EXIGE_DECLARADA \/ emerg) /\ (~EXIGE_TOPE \/ obj[i] =< TOPE))

InitE == Init /\ emerg = FALSE /\ emI = [i \in Ids |-> FALSE]

DeclaraEmergencia ==
    /\ ~emerg /\ emerg' = TRUE
    /\ UNCHANGED <<vars, emI>>

LevantaEmergencia ==
    /\ emerg /\ emerg' = FALSE
    /\ UNCHANGED <<vars, emI>>

SolicitarE(i, g, o, u) ==
    /\ emerg
    /\ Supera(o)
    /\ st[i] = "NINGUNA"
    /\ \A j \in Ids : j < i => st[j] # "NINGUNA"
    /\ estadoC[g] # "FUERA_SERVICIO"                                   \* RN-13
    /\ \A j \in Ids : ~(st[j] \in Activos /\ gate[j] = g)              \* RN-03
    /\ PasoOkE(apertura[g], o)                                         \* RN-04 con el paso de emergencia
    /\ (~EXIGE_TOPE \/ o =< TOPE)
    /\ st' = [st EXCEPT ![i] = "SOLICITADA"]
    /\ gate' = [gate EXCEPT ![i] = g]
    /\ ant' = [ant EXCEPT ![i] = apertura[g]]
    /\ obj' = [obj EXCEPT ![i] = o]
    /\ sol' = [sol EXCEPT ![i] = u]
    /\ emI' = [emI EXCEPT ![i] = TRUE]
    /\ UNCHANGED <<apertura, estadoC, evac, aut, sim, ejec, emerg>>

AutorizarE(i, a) ==
    /\ emI[i]
    /\ st[i] = "SIMULADA"
    /\ (~EXIGE_SEGREGACION \/ a # sol[i])                              \* RN-06 se mantiene
    /\ (~EXIGE_VIGENCIA \/ Vigente(i))                                 \* RN-05 se mantiene
    /\ SeguraE(i)
    /\ st' = [st EXCEPT ![i] = "AUTORIZADA"]
    /\ aut' = [aut EXCEPT ![i] = a]
    /\ UNCHANGED <<apertura, estadoC, evac, gate, ant, obj, sol, sim, ejec, emerg, emI>>

IniciarE(i) ==
    /\ emI[i]
    /\ st[i] = "AUTORIZADA"
    /\ estadoC[gate[i]] # "FUERA_SERVICIO"
    /\ SeguraE(i)
    /\ st' = [st EXCEPT ![i] = "EN_EJECUCION"]
    /\ ejec' = [ejec EXCEPT ![i] = 0]
    /\ estadoC' = [estadoC EXCEPT ![gate[i]] = "EN_MANIOBRA"]
    /\ UNCHANGED <<apertura, evac, gate, ant, obj, sol, aut, sim, emerg, emI>>

NextE ==
    \/ (Next /\ UNCHANGED <<emerg, emI>>)
    \/ DeclaraEmergencia
    \/ LevantaEmergencia
    \/ \E i \in Ids, g \in Gates, o \in Ap, u \in Users : SolicitarE(i, g, o, u)
    \/ \E i \in Ids, a \in Users : AutorizarE(i, a)
    \/ \E i \in Ids : IniciarE(i)

SpecE == InitE /\ [][NextE]_varsE

TipoOkE == TipoOk /\ emerg \in BOOLEAN /\ emI \in [Ids -> BOOLEAN]

(***************************************************************************)
(* Propiedades                                                             *)
(***************************************************************************)
\* Paso de emergencia (reemplaza INV-08 para las maniobras de emergencia).
Inv08E_Paso == \A i \in Ids : st[i] # "NINGUNA" => (IF emI[i] THEN PasoOkE(ant[i], obj[i]) ELSE PasoOk(ant[i], obj[i]))

\* REQ-C01 + REQ-C02: la regla revisada de «seguro al avanzar».
P01E_SeguraAlAvanzar ==
    [][\A i \in Ids :
        (st'[i] \in {"SOLICITADA", "AUTORIZADA", "EN_EJECUCION"} /\ st'[i] # st[i])
            => (~Supera(obj'[i]) \/ evac' \/ (emI'[i] /\ emerg' /\ obj'[i] =< TOPE))]_varsE

\* Y la apertura sin evacuación NUNCA pasa de TOPE.
P02E_TopeSinEvacuacion ==
    [][\A i \in Ids :
        (st'[i] \in {"AUTORIZADA", "EN_EJECUCION"} /\ st'[i] # st[i]) => (evac' \/ obj'[i] =< TOPE)]_varsE

\* Segregación (RN-06) también en emergencia: es la propiedad base, repetida sobre la especificación extendida.
Inv04E_Segregacion == Inv04_Segregacion

\* Alcanzabilidad de la meta de REQ-C02: la compuerta llega a TOPE en UNA sola maniobra desde cerrada.
\* Se ESPERA que sea alcanzable solo si PASO_EMERG >= TOPE.
NoMeta80EnUnaManiobra == \A i \in Ids : ~(st[i] = "EJECUTADA" /\ ant[i] = 0 /\ obj[i] = TOPE)

\* Existe una maniobra por encima de LIM sin evacuación (solo posible con la excepción).
NoSobreLimSinEvac == \A i \in Ids : ~(st[i] \in {"AUTORIZADA", "EN_EJECUCION", "EJECUTADA"} /\ Supera(obj[i]) /\ ~evac)
\* Vivacidad P-08 sobre la especificación EXTENDIDA con emergencias (la equidad es la de LB-1: el tiempo avanza, el
\* vigilante actúa, el operador confirma y el actuador responde). Declarar o levantar una emergencia no es una acción justa.
EquidadE ==
    /\ WF_varsE(Tick /\ UNCHANGED <<emerg, emI>>)
    /\ \A i \in Ids : WF_varsE(Vigilante(i) /\ UNCHANGED <<emerg, emI>>)
    /\ \A i \in Ids : WF_varsE((\E v \in Ap : ConfirmarManual(i, v)) /\ UNCHANGED <<emerg, emI>>)
    /\ \A i \in Ids : WF_varsE((AckCoincide(i) \/ (\E r \in Ap : AckDiscrepa(i, r)) \/ FalloEnvio(i)) /\ UNCHANGED <<emerg, emI>>)
SpecEConEquidad == SpecE /\ EquidadE

================================================================================
