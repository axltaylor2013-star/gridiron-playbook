// ═══════════════════════════════════════════════════════════════
// GridIron Playbook — Team Hub UI Module
// ═══════════════════════════════════════════════════════════════
// Provides the "Team" tab UI for creating/joining teams,
// pushing/pulling playbooks, and viewing team members.
// Depends on: firebase-sync.js (GIP_SYNC)
// ═══════════════════════════════════════════════════════════════

var TEAM_HUB = (function(){
  'use strict';

  // ── RENDER MAIN VIEW ───────────────────────────────────
  function render(){
    var wrap = document.getElementById('team-hub-content');
    if(!wrap) return;

    if(!GIP_SYNC.isReady()){
      wrap.innerHTML = _renderSetupNeeded();
      return;
    }

    if(!GIP_SYNC.isConnected()){
      wrap.innerHTML = _renderJoinOrCreate();
      return;
    }

    var user = GIP_SYNC.currentUser();
    if(user.role === 'parent'){
      wrap.innerHTML = _renderParentView(user);
    } else if(user.role === 'player'){
      wrap.innerHTML = _renderPlayerView(user);
    } else {
      wrap.innerHTML = _renderCoachView(user);
    }
  }

  // ── FIREBASE NOT CONFIGURED ────────────────────────────
  function _renderSetupNeeded(){
    return '<div style="text-align:center;padding:40px 20px;">'+
      '<div style="font-size:32px;margin-bottom:12px;">🔗</div>'+
      '<p style="font-size:16px;font-weight:700;color:#888;margin-bottom:4px;">Team Sync Not Set Up</p>'+
      '<p style="font-size:12px;color:#555;margin-bottom:16px;">'+
        'Firebase needs to be configured to enable team sharing.<br/>'+
        'Your app works fine without it — everything stays local.'+
      '</p>'+
      '<p style="font-size:11px;color:#444;background:#111;padding:12px;border-radius:6px;text-align:left;max-width:360px;margin:0 auto;">'+
        'To enable:<br/>1. Create a free Firebase project at firebase.google.com<br/>'+
        '2. Add your config to firebase-sync.js<br/>'+
        '3. Include the Firebase SDK scripts in index.html'+
      '</p>'+
    '</div>';
  }

  // ── JOIN OR CREATE TEAM ────────────────────────────────
  function _renderJoinOrCreate(){
    return '<div style="text-align:center;padding:30px 20px;">'+
      '<div style="font-size:32px;margin-bottom:12px;">🏈</div>'+
      '<p style="font-size:16px;font-weight:700;color:#fff;margin-bottom:16px;">Connect Your Team</p>'+

      // CREATE TEAM (Coach)
      '<div style="background:#161616;border:1px solid #222;border-radius:8px;padding:16px;max-width:360px;margin:0 auto 16px;text-align:left;">'+
        '<h4 style="font-size:13px;font-weight:700;color:#fff;margin-bottom:10px;">🧑‍🏫 I\'m a Coach — Create a Team</h4>'+
        '<div style="margin-bottom:8px;">'+
          '<input type="text" id="th-coach-name" placeholder="Your name" style="width:100%;background:#111;border:1px solid #333;color:#fff;border-radius:4px;padding:8px;font-size:12px;margin-bottom:6px;"/>'+
        '</div>'+
        '<button onclick="TEAM_HUB.doCreateTeam()" style="width:100%;padding:10px;background:var(--primary);color:#fff;border:none;border-radius:6px;font-size:13px;font-weight:700;cursor:pointer;">Create Team</button>'+
      '</div>'+

      '<p style="font-size:11px;color:#444;margin-bottom:16px;">— or —</p>'+

      // JOIN TEAM (Player/Assistant)
      '<div style="background:#161616;border:1px solid #222;border-radius:8px;padding:16px;max-width:360px;margin:0 auto;text-align:left;">'+
        '<h4 style="font-size:13px;font-weight:700;color:#fff;margin-bottom:10px;">🏃 Join an Existing Team</h4>'+
        '<input type="text" id="th-team-code" placeholder="Team code (e.g. REBELS-7X4K)" style="width:100%;background:#111;border:1px solid #333;color:#fff;border-radius:4px;padding:8px;font-size:12px;margin-bottom:6px;text-transform:uppercase;"/>'+
        '<input type="text" id="th-member-name" placeholder="Your name" style="width:100%;background:#111;border:1px solid #333;color:#fff;border-radius:4px;padding:8px;font-size:12px;margin-bottom:6px;"/>'+
        '<div style="display:flex;gap:6px;margin-bottom:8px;">'+
          '<select id="th-join-role" style="flex:1;background:#111;border:1px solid #333;color:#fff;border-radius:4px;padding:8px;font-size:12px;">'+
            '<option value="player">Player</option>'+
            '<option value="coach">Assistant Coach</option>'+
            '<option value="parent">Parent</option>'+
          '</select>'+
          '<select id="th-join-pos" style="flex:1;background:#111;border:1px solid #333;color:#fff;border-radius:4px;padding:8px;font-size:12px;">'+
            '<option value="">Position (optional)</option>'+
            (typeof getAllPositions === 'function' ? getAllPositions() : ['QB','RB','FB','WR','TE','SL','C','OG','OT','H-B','DT','DE','DL','NT','MLB','OLB','CB','SS','FS','LB','NB']).map(function(p){ return '<option value="'+p+'">'+p+'</option>'; }).join('')+
          '</select>'+
        '</div>'+
        '<button onclick="TEAM_HUB.doJoinTeam()" style="width:100%;padding:10px;background:#2a4a2a;color:#fff;border:none;border-radius:6px;font-size:13px;font-weight:700;cursor:pointer;">Join Team</button>'+
      '</div>'+
    '</div>';
  }

  // ── COACH VIEW ─────────────────────────────────────────
  function _renderCoachView(user){
    return '<div style="padding:16px;">'+
      // Team info card
      '<div style="background:#161616;border:1px solid #222;border-radius:8px;padding:16px;margin-bottom:12px;">'+
        '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">'+
          '<h3 style="font-size:15px;font-weight:700;color:#fff;margin:0;">Team Dashboard</h3>'+
          '<span style="font-size:10px;color:#555;">'+user.role.replace('_',' ').toUpperCase()+'</span>'+
        '</div>'+
        '<div style="background:#111;border:1px solid #2a2a2a;border-radius:6px;padding:12px;margin-bottom:10px;text-align:center;">'+
          '<div style="font-size:10px;color:#666;text-transform:uppercase;letter-spacing:1px;margin-bottom:4px;">Team Code — Share this with your team</div>'+
          '<div id="th-team-code-display" style="font-size:22px;font-weight:800;color:var(--primary-light);letter-spacing:3px;cursor:pointer;" onclick="TEAM_HUB.copyTeamCode()">'+
            user.teamCode+
          '</div>'+
          '<div style="font-size:10px;color:#555;margin-top:4px;">Tap to copy</div>'+
        '</div>'+
        '<p style="font-size:11px;color:#666;">Logged in as <strong style="color:#ccc;">'+escH(user.name)+'</strong></p>'+
      '</div>'+

      // Sync actions
      '<div style="background:#161616;border:1px solid #222;border-radius:8px;padding:16px;margin-bottom:12px;">'+
        '<h4 style="font-size:13px;font-weight:700;color:#fff;margin-bottom:10px;">📤 Sync Playbook</h4>'+
        '<p style="font-size:11px;color:#666;margin-bottom:10px;">Push your current playbook to the cloud so your team can access it.</p>'+
        '<div style="display:flex;gap:8px;flex-wrap:wrap;">'+
          '<button onclick="TEAM_HUB.doPushPlaybook()" style="padding:10px 16px;background:var(--primary);color:#fff;border:none;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer;">⬆️ Push to Team</button>'+
          '<button onclick="TEAM_HUB.doPullPlaybook()" style="padding:10px 16px;background:#2a3a4a;color:#fff;border:none;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer;">⬇️ Pull from Cloud</button>'+
        '</div>'+
        '<div id="th-sync-status" style="font-size:11px;color:#555;margin-top:8px;"></div>'+
      '</div>'+

      // Team members
      '<div style="background:#161616;border:1px solid #222;border-radius:8px;padding:16px;margin-bottom:12px;">'+
        '<h4 style="font-size:13px;font-weight:700;color:#fff;margin-bottom:10px;">👥 Team Members</h4>'+
        '<div id="th-members-list" style="color:#666;font-size:12px;">Loading...</div>'+
        '<button onclick="TEAM_HUB.loadMembers()" style="margin-top:8px;padding:6px 12px;background:#222;color:#aaa;border:1px solid #333;border-radius:4px;font-size:11px;cursor:pointer;">🔄 Refresh</button>'+
      '</div>'+

      // Film Room progress
      '<div style="background:#161616;border:1px solid #222;border-radius:8px;padding:16px;margin-bottom:12px;">'+
        '<h4 style="font-size:13px;font-weight:700;color:#fff;margin-bottom:10px;">📊 Film Room Progress</h4>'+
        '<div id="th-completions-list" style="color:#666;font-size:12px;">Tap refresh to load player progress.</div>'+
        '<button onclick="TEAM_HUB.loadCompletions()" style="margin-top:8px;padding:6px 12px;background:#222;color:#aaa;border:1px solid #333;border-radius:4px;font-size:11px;cursor:pointer;">🔄 Load Progress</button>'+
      '</div>'+

      // Leave team
      '<div style="text-align:center;padding:10px;">'+
        '<button onclick="TEAM_HUB.doLeaveTeam()" style="padding:8px 16px;background:#333;color:#f44;border:1px solid #f44;border-radius:5px;font-size:11px;font-weight:600;cursor:pointer;">Leave Team</button>'+
      '</div>'+
    '</div>';
  }

  // ── PARENT VIEW ────────────────────────────────────────
  function _renderParentView(user){
    return '<div style="padding:16px;">'+
      '<div style="background:#161616;border:1px solid #222;border-radius:8px;padding:16px;margin-bottom:12px;">'+
        '<div style="display:flex;align-items:center;gap:10px;margin-bottom:12px;">'+
          '<div style="font-size:24px;">👨‍👩‍👦</div>'+
          '<div><div style="font-weight:700;font-size:15px;">'+user.name+'</div>'+
          '<div style="font-size:11px;color:#888;">Parent · Team '+user.teamCode+'</div></div>'+
        '</div>'+
        '<p style="font-size:12px;color:#888;margin-bottom:12px;">Switch to the <b>Schedule</b> tab above to see upcoming practices, games, and events.</p>'+
        '<button onclick="TEAM_HUB.doPullPlaybook()" style="padding:10px 16px;background:#2a4a2a;color:#fff;border:none;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer;width:100%;">🔄 Sync Latest Schedule</button>'+
        '<div id="th-sync-status" style="font-size:11px;color:#666;margin-top:6px;text-align:center;"></div>'+
      '</div>'+
      '<button onclick="if(confirm(\'Leave this team?\')){GIP_SYNC.leaveTeam().then(function(){TEAM_HUB.render();toast(\'Left team\');});}" style="width:100%;padding:10px;background:#1a1a1a;color:#666;border:1px solid #333;border-radius:6px;font-size:12px;cursor:pointer;">Leave Team</button>'+
    '</div>';
  }

  // ── PLAYER VIEW ────────────────────────────────────────
  function _renderPlayerView(user){
    return '<div style="padding:16px;">'+
      '<div style="background:#161616;border:1px solid #222;border-radius:8px;padding:16px;margin-bottom:12px;">'+
        '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">'+
          '<h3 style="font-size:15px;font-weight:700;color:#fff;margin:0;">Team Connection</h3>'+
          '<span style="font-size:10px;color:#555;">PLAYER</span>'+
        '</div>'+
        '<p style="font-size:12px;color:#888;margin-bottom:4px;">Team: <strong style="color:#ccc;">'+escH(user.teamCode)+'</strong></p>'+
        '<p style="font-size:12px;color:#888;">Name: <strong style="color:#ccc;">'+escH(user.name)+'</strong>'+(user.position?' · <strong style="color:#ccc;">'+user.position+'</strong>':'')+'</p>'+
      '</div>'+

      '<div style="background:#161616;border:1px solid #222;border-radius:8px;padding:16px;margin-bottom:12px;">'+
        '<h4 style="font-size:13px;font-weight:700;color:#fff;margin-bottom:10px;">📥 Get Playbook</h4>'+
        '<p style="font-size:11px;color:#666;margin-bottom:10px;">Pull the latest playbook, plays, and Film Room assignments from your coach.</p>'+
        '<button onclick="TEAM_HUB.doPullPlaybook()" style="padding:10px 16px;background:#2a4a2a;color:#fff;border:none;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer;">⬇️ Pull Latest Playbook</button>'+
        '<div id="th-sync-status" style="font-size:11px;color:#555;margin-top:8px;"></div>'+
      '</div>'+

      '<div style="background:#161616;border:1px solid #222;border-radius:8px;padding:16px;margin-bottom:12px;">'+
        '<h4 style="font-size:13px;font-weight:700;color:#fff;margin-bottom:10px;">📤 Sync My Progress</h4>'+
        '<p style="font-size:11px;color:#666;margin-bottom:10px;">Push your Film Room completions and notes so your coach can see your progress.</p>'+
        '<button onclick="TEAM_HUB.doPushCompletions()" style="padding:10px 16px;background:#2a3a4a;color:#fff;border:none;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer;">⬆️ Sync My Progress</button>'+
      '</div>'+

      '<div style="text-align:center;padding:10px;">'+
        '<button onclick="TEAM_HUB.doLeaveTeam()" style="padding:8px 16px;background:#333;color:#f44;border:1px solid #f44;border-radius:5px;font-size:11px;font-weight:600;cursor:pointer;">Leave Team</button>'+
      '</div>'+
    '</div>';
  }

  // ── ACTIONS ────────────────────────────────────────────
  function doCreateTeam(){
    var name = document.getElementById('th-coach-name').value.trim();
    if(!name){ toast('Enter your name'); return; }

    var statusEl = document.getElementById('th-sync-status');
    toast('Creating team...');

    GIP_SYNC.createTeam(name, TEAM.name, { primary: TEAM.color1, secondary: TEAM.color2 })
      .then(function(result){
        toast('Team created! Code: ' + result.teamCode);
        render();
        // Auto-load members
        setTimeout(loadMembers, 500);
      })
      .catch(function(err){
        toast('Error: ' + (err.message || err));
      });
  }

  function doJoinTeam(){
    var code = document.getElementById('th-team-code').value.trim();
    var name = document.getElementById('th-member-name').value.trim();
    var role = document.getElementById('th-join-role').value;
    var pos = document.getElementById('th-join-pos').value;
    if(!code){ toast('Enter the team code'); return; }
    if(!name){ toast('Enter your name'); return; }

    toast('Joining team...');

    GIP_SYNC.joinTeam(code, name, role, pos)
      .then(function(result){
        toast('Joined ' + result.teamName + '! 🏈');
        render();
      })
      .catch(function(err){
        toast('Error: ' + (err.message || err));
      });
  }

  function doPushPlaybook(){
    var statusEl = document.getElementById('th-sync-status');
    if(statusEl) statusEl.textContent = 'Pushing playbook...';

    // Gather current local data
    var data = {
      plays: typeof savedPlays !== 'undefined' ? savedPlays : [],
      formations: typeof customFormations !== 'undefined' ? customFormations : [],
      gamePlans: typeof gamePlans !== 'undefined' ? gamePlans : [],
      roster: typeof roster !== 'undefined' ? roster : [],
      filmRoom: typeof filmAssignments !== 'undefined' ? filmAssignments : [],
      events: typeof teamEvents !== 'undefined' ? teamEvents : []
    };

    GIP_SYNC.pushPlaybook(data)
      .then(function(result){
        if(statusEl) statusEl.textContent = 'Playbook pushed! ✓ ' + new Date().toLocaleTimeString();
        toast('Playbook synced to cloud ✓');
      })
      .catch(function(err){
        if(statusEl) statusEl.textContent = 'Push failed: ' + (err.message || err);
        toast('Sync failed: ' + (err.message || err));
      });
  }

  function doPullPlaybook(){
    var statusEl = document.getElementById('th-sync-status');
    if(statusEl) statusEl.textContent = 'Pulling playbook...';

    GIP_SYNC.pullPlaybook()
      .then(function(data){
        // Merge into local data (same logic as import)
        if(data.plays && data.plays.length){
          var existingIds = {};
          savedPlays.forEach(function(p){ existingIds[p.id]=true; });
          data.plays.forEach(function(p){ if(!existingIds[p.id]) savedPlays.push(p); });
          persist();
        }
        if(data.formations && data.formations.length){
          var existingFIds = {};
          customFormations.forEach(function(f){ existingFIds[f.id]=true; });
          data.formations.forEach(function(f){ if(!existingFIds[f.id]) customFormations.push(f); });
          persistFormations();
        }
        if(data.roster && data.roster.length){
          var existingRIds = {};
          roster.forEach(function(r){ existingRIds[r.id]=true; });
          data.roster.forEach(function(r){ if(!existingRIds[r.id]) roster.push(r); });
          persistRoster();
        }
        if(data.gamePlans && data.gamePlans.length){
          var existingGIds = {};
          gamePlans.forEach(function(g){ existingGIds[g.id]=true; });
          data.gamePlans.forEach(function(g){ if(!existingGIds[g.id]) gamePlans.push(g); });
          persistGamePlans();
        }
        if(data.filmRoom && data.filmRoom.length){
          var existingFRIds = {};
          filmAssignments.forEach(function(a){ existingFRIds[a.id]=true; });
          data.filmRoom.forEach(function(a){ if(!existingFRIds[a.id]) filmAssignments.push(a); });
          persistFilmRoom();
        }
        if(data.events && data.events.length && typeof teamEvents !== 'undefined'){
          var existingEIds = {};
          teamEvents.forEach(function(e){ existingEIds[e.id]=true; });
          data.events.forEach(function(e){ if(!existingEIds[e.id]) teamEvents.push(e); });
          if(typeof persistEvents === 'function') persistEvents();
        }

        // Re-render everything
        renderPlayList(); renderCustomFormations(); renderRoster(); renderGamePlanList();

        if(statusEl) statusEl.textContent = 'Playbook pulled! ✓ ' + new Date().toLocaleTimeString();
        toast('Playbook updated from cloud ✓');
      })
      .catch(function(err){
        if(statusEl) statusEl.textContent = 'Pull failed: ' + (err.message || err);
        toast('Pull failed: ' + (err.message || err));
      });
  }

  function doPushCompletions(){
    // Build completions object from local filmAssignments
    var user = GIP_SYNC.currentUser();
    var myKey = user.position || 'player';
    var completions = {};

    filmAssignments.forEach(function(a){
      if(a.completedBy && a.completedBy[myKey]){
        completions[a.id] = {
          done: true,
          note: (a.notes && a.notes[myKey]) || '',
          updatedAt: new Date().toISOString()
        };
      }
    });

    GIP_SYNC.pushCompletions(completions)
      .then(function(){
        toast('Progress synced to coach ✓');
      })
      .catch(function(err){
        toast('Sync failed: ' + (err.message || err));
      });
  }

  function loadMembers(){
    var el = document.getElementById('th-members-list');
    if(!el) return;
    el.innerHTML = 'Loading...';

    GIP_SYNC.getTeamMembers()
      .then(function(members){
        if(!members.length){
          el.innerHTML = '<p style="color:#555;">No members yet.</p>';
          return;
        }
        el.innerHTML = members.map(function(m){
          var roleColor = m.role==='head_coach'?'#ffd700':m.role==='coach'?'#7b9fd4':'#6bbd6b';
          var roleLabel = m.role==='head_coach'?'HC':m.role==='coach'?'AC':'P';
          return '<div style="display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid #1a1a1a;">'+
            '<span style="background:'+roleColor+';color:#000;font-size:9px;font-weight:800;padding:2px 6px;border-radius:3px;">'+roleLabel+'</span>'+
            '<span style="color:#ccc;font-size:12px;font-weight:600;">'+escH(m.name)+'</span>'+
            (m.position?'<span style="color:#666;font-size:11px;">'+m.position+'</span>':'')+
          '</div>';
        }).join('');
      })
      .catch(function(err){
        el.innerHTML = '<p style="color:#f44;">Error: '+(err.message||err)+'</p>';
      });
  }

  function loadCompletions(){
    var el = document.getElementById('th-completions-list');
    if(!el) return;
    el.innerHTML = 'Loading...';

    Promise.all([GIP_SYNC.getAllCompletions(), GIP_SYNC.getTeamMembers()])
      .then(function(results){
        var completions = results[0];
        var members = results[1];

        // Build member lookup
        var memberMap = {};
        members.forEach(function(m){ memberMap[m.id] = m; });

        // Build summary per assignment
        var assignments = filmAssignments || [];
        if(!assignments.length){
          el.innerHTML = '<p style="color:#555;">No Film Room assignments to track.</p>';
          return;
        }

        var html = assignments.slice(0, 20).map(function(a){
          var doneCount = 0;
          var playerCount = members.filter(function(m){return m.role==='player';}).length;

          Object.keys(completions).forEach(function(userId){
            var userCompletions = completions[userId];
            if(userCompletions[a.id] && userCompletions[a.id].done) doneCount++;
          });

          var pct = playerCount > 0 ? Math.round((doneCount/playerCount)*100) : 0;
          var barColor = pct >= 80 ? '#6bbd6b' : pct >= 50 ? '#bdb76b' : '#d48a8a';

          return '<div style="margin-bottom:8px;">'+
            '<div style="display:flex;justify-content:space-between;margin-bottom:2px;">'+
              '<span style="font-size:11px;color:#ccc;font-weight:600;">'+escH(a.title)+'</span>'+
              '<span style="font-size:10px;color:#888;">'+doneCount+'/'+playerCount+'</span>'+
            '</div>'+
            '<div style="height:6px;background:#222;border-radius:3px;overflow:hidden;">'+
              '<div style="height:100%;width:'+pct+'%;background:'+barColor+';border-radius:3px;transition:width 0.3s;"></div>'+
            '</div>'+
          '</div>';
        }).join('');

        el.innerHTML = html;
      })
      .catch(function(err){
        el.innerHTML = '<p style="color:#f44;">Error: '+(err.message||err)+'</p>';
      });
  }

  function copyTeamCode(){
    var user = GIP_SYNC.currentUser();
    if(!user) return;
    try {
      navigator.clipboard.writeText(user.teamCode);
      toast('Team code copied! 📋');
    } catch(e){
      // Fallback
      var ta = document.createElement('textarea');
      ta.value = user.teamCode;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      toast('Team code copied! 📋');
    }
  }

  function doLeaveTeam(){
    if(!confirm('Leave this team? You\'ll need the team code to rejoin.')) return;
    GIP_SYNC.leaveTeam().then(function(){
      toast('Left team');
      render();
    });
  }

  // ── PUBLIC API ─────────────────────────────────────────
  return {
    render: render,
    doCreateTeam: doCreateTeam,
    doJoinTeam: doJoinTeam,
    doPushPlaybook: doPushPlaybook,
    doPullPlaybook: doPullPlaybook,
    doPushCompletions: doPushCompletions,
    loadMembers: loadMembers,
    loadCompletions: loadCompletions,
    copyTeamCode: copyTeamCode,
    doLeaveTeam: doLeaveTeam
  };

})();
