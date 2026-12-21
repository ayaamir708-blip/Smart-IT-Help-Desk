"""Troubleshooting knowledge graph + BFS / DFS (uninformed search) written from scratch.

symptom --> cause --> ... --> fix.  Goal test: the node is a 'fix'.
"""
from collections import deque

# id | type | category | label | keywords
_NODES = """
n_off|symptom|Network|No internet|internet connect offline wifi network access
n_slow|symptom|Network|Slow connection|slow lag speed buffer ping
n_router|cause|Network|Router problem|router
n_heat|cause|Network|Router overheating|router heat
n_hw|cause|Network|Failing router hardware|router
n_adapter|cause|Network|Adapter or driver fault|adapter driver
n_dns|cause|Network|DNS failure|dns website
n_signal|cause|Network|Weak signal|signal far
f_power|fix|Network|Power-cycle the router (30 s)|restart router
f_driver|fix|Network|Reinstall the network driver|driver
f_dns|fix|Network|Flush the DNS cache|dns
f_closer|fix|Network|Move closer to the access point|signal
f_neteam|fix|Network|Escalate to the Network Team|escalate
h_dead|symptom|Hardware|Device will not start|turn power dead black
h_heat|symptom|Hardware|Overheating or noisy|overheat fan noise hot
h_batt|cause|Hardware|Battery or charger fault|battery charge charger
h_psu|cause|Hardware|Power supply failure|power
h_board|cause|Hardware|Motherboard damage|screen display board
h_dust|cause|Hardware|Dust blocking the fan|fan dust overheat
f_cable|fix|Hardware|Try another charger or cable|charger cable
f_clean|fix|Hardware|Clean the vents and fan|dust fan
f_swap|fix|Hardware|Hold power 15 s and reboot|reboot power
f_hwteam|fix|Hardware|Escalate to the Hardware Team|escalate
s_crash|symptom|Software|Application crashes|crash freeze error
s_inst|symptom|Software|Installation fails|install setup
s_corrupt|cause|Software|Corrupted installation|corrupt
s_old|cause|Software|Outdated version|update version
s_dll|cause|Software|Missing runtime library|dll runtime
s_lic|cause|Software|License problem|license key
f_repair|fix|Software|Repair or reinstall the program|reinstall repair
f_update|fix|Software|Update the application|update
f_runtime|fix|Software|Install the runtime package|runtime
f_swteam|fix|Software|Escalate to the Software Team|escalate
a_lock|symptom|Account|Cannot sign in|login sign password
a_code|symptom|Account|No verification code|code otp verification
a_wrong|cause|Account|Wrong or old password|password
a_locked|cause|Account|Account locked|lock attempt
a_admin|cause|Account|Disabled by administrator|disable suspend
a_phone|cause|Account|Phone number changed|phone
f_reset|fix|Account|Reset the password|reset password
f_wait|fix|Account|Wait 15 min then retry|wait
f_phone|fix|Account|Update recovery phone|phone
f_acteam|fix|Account|Escalate to Account Support|escalate
p_load|symptom|University Platform|Portal will not load|portal page load moodle
p_sub|symptom|University Platform|Submission fails|submit upload assignment
p_file|cause|University Platform|File too large or wrong format|file size format pdf
p_cache|cause|University Platform|Stale browser cache|cache browser
p_down|cause|University Platform|Platform maintenance|down maintenance
p_course|cause|University Platform|Enrollment not synced|course enroll
f_compress|fix|University Platform|Compress the file and retry|file compress
f_cache|fix|University Platform|Clear cache or try another browser|cache browser
f_status|fix|University Platform|Check the platform status page|status
f_plteam|fix|University Platform|Escalate to Platform Support|escalate
"""
# adjacency order matters: deep, unlucky branches are listed first so DFS and BFS differ.
_EDGES = """
n_off: n_router n_adapter n_dns
n_slow: n_signal n_router
n_router: n_heat f_power
n_heat: n_hw
n_hw: f_neteam
n_adapter: f_driver
n_dns: f_dns
n_signal: f_closer
h_dead: h_psu h_batt
h_heat: h_dust h_board
h_psu: h_board f_swap
h_board: f_hwteam
h_batt: f_cable
h_dust: f_clean
s_crash: s_corrupt s_old s_dll
s_inst: s_lic s_dll
s_corrupt: s_old f_repair
s_old: f_update
s_dll: f_runtime
s_lic: f_swteam
a_lock: a_admin a_locked a_wrong
a_code: a_phone
a_admin: f_acteam
a_locked: f_wait
a_wrong: f_reset
a_phone: f_phone
p_load: p_down p_cache
p_sub: p_course p_file
p_down: f_status
p_cache: f_cache
p_course: p_down
p_file: f_compress
"""

NODES, EDGES = {}, {}
for line in _NODES.strip().splitlines():
    i, typ, cat, label, kw = line.split("|")
    NODES[i] = {"id": i, "type": typ, "category": cat, "label": label, "kw": kw.split()}
for line in _EDGES.strip().splitlines():
    a, bs = line.split(":")
    EDGES[a.strip()] = bs.split()


def is_goal(n):
    return NODES[n]["type"] == "fix"


def bfs(start):
    """Queue (FIFO): explores level by level, so the first fix found has the fewest steps."""
    frontier, parent, order = deque([start]), {start: None}, []
    while frontier:
        n = frontier.popleft()
        order.append(n)
        if is_goal(n):
            return _result("BFS", start, n, parent, order)
        for m in EDGES.get(n, []):
            if m not in parent:
                parent[m] = n
                frontier.append(m)
    return _result("BFS", start, None, parent, order)


def dfs(start):
    """Stack (LIFO) with the neighbour order preserved: dives deep before backing up."""
    stack, parent, order, seen = [(start, None)], {}, [], set()
    while stack:
        n, p = stack.pop()
        if n in seen:
            continue
        seen.add(n)
        parent[n] = p
        order.append(n)
        if is_goal(n):
            return _result("DFS", start, n, parent, order)
        for m in reversed(EDGES.get(n, [])):
            if m not in seen:
                stack.append((m, n))
    return _result("DFS", start, None, parent, order)


def _result(name, start, goal, parent, order):
    path = []
    n = goal
    while n is not None and goal is not None:
        path.append(n)
        n = parent[n]
    path.reverse()
    return {"algorithm": name, "start": start, "goal": goal, "path": path, "steps": max(len(path) - 1, 0),
            "expanded": order, "expanded_count": len(order)}


def start_node(category, tokens):
    """Pick the symptom of the predicted category whose keywords overlap the ticket the most."""
    cands = [n for n in NODES.values() if n["type"] == "symptom" and n["category"] == category]
    score = lambda n: sum(1 for t in tokens for k in n["kw"] if t.startswith(k[:4]) or k.startswith(t[:4]) and len(t) > 3)
    return max(cands, key=score)["id"]


def subgraph(category):
    ids = [n for n in NODES if NODES[n]["category"] == category]
    return {"nodes": [NODES[i] for i in ids],
            "edges": [[a, b] for a in ids for b in EDGES.get(a, []) if b in NODES]}
