// ═══════════════════════════════════════════════════════════════
// GridIron Playbook — Firebase Team Sync Module (Phase 1)
// ═══════════════════════════════════════════════════════════════
// This module is SEPARATE from the main app. It adds cloud sync
// as an opt-in feature. The app works 100% locally without it.
//
// HOW IT WORKS:
// 1. Coach creates a team → gets a team code (e.g., "REBELS-7X4K")
// 2. Coach pushes their playbook to Firebase
// 3. Players/assistant coaches join with the team code
// 4. Players pull the playbook and see Film Room assignments
// 5. Player completions & notes sync back to coach
//
// ROLES:
// - "head_coach"  → full read/write, can manage team
// - "coach"       → read/write plays, assignments, roster
// - "player"      → read-only plays, can update own completions/notes
//
// DATA STRUCTURE (Firestore):
// teams/{teamCode}/
//   config: { name, createdBy, createdAt, colors }
//   members/{odellId}: { name, role, position, joinedAt }
//   playbook: { plays, formations, gamePlans, roster, filmRoom, updatedAt }
//   completions/{odellId}: { [assignmentId]: { done, note, updatedAt } }
// ═══════════════════════════════════════════════════════════════

var GIP_SYNC = (function(){
  'use strict';

  // ── STATE ──────────────────────────────────────────────
  var _firebaseReady = false;
  var _db = null;
  var _currentUser = null;  // { id, name, role, position, teamCode }
  var _teamData = null;
  var _listeners = [];      // Firestore snapshot listeners to clean up

  // ── FIREBASE CONFIG ────────────────────────────────────
  var FIREBASE_CONFIG = {
    apiKey: "AIzaSyA5yHdbidHPKZnHYVfxmR1sydkSlES99l0",
    authDomain: "gridiron-playbook-e7b29.firebaseapp.com",
    projectId: "gridiron-playbook-e7b29",
    storageBucket: "gridiron-playbook-e7b29.firebasestorage.app",
    messagingSenderId: "37632791233",
    appId: "1:37632791233:web:da9cf6d867e80cebe37a40",
    measurementId: "G-7YTPC05J1B"
  };

  // ── INIT ───────────────────────────────────────────────
  function init(config){
    if(config) FIREBASE_CONFIG = config;
    if(!FIREBASE_CONFIG.apiKey){
      console.log('[GIP_SYNC] No Firebase config — running in local-only mode');
      return Promise.resolve(false);
    }
    try {
      if(!firebase.apps.length){
        firebase.initializeApp(FIREBASE_CONFIG);
      }
      _db = firebase.firestore();
      _firebaseReady = true;
      // Load saved user session
      _loadSession();
      console.log('[GIP_SYNC] Firebase initialized');
      return Promise.resolve(true);
    } catch(e){
      console.error('[GIP_SYNC] Firebase init failed:', e);
      return Promise.resolve(false);
    }
  }

  function isReady(){ return _firebaseReady; }
  function isConnected(){ return _firebaseReady && _currentUser && _currentUser.teamCode; }
  function currentUser(){ return _currentUser; }
  function teamData(){ return _teamData; }

  // ── SESSION PERSISTENCE ────────────────────────────────
  function _saveSession(){
    try{ localStorage.setItem('gip_sync_user', JSON.stringify(_currentUser)); }catch(e){}
  }
  function _loadSession(){
    try{
      var d = localStorage.getItem('gip_sync_user');
      if(d) _currentUser = JSON.parse(d);
    }catch(e){}
  }
  function clearSession(){
    _currentUser = null;
    _teamData = null;
    _cleanupListeners();
    try{ localStorage.removeItem('gip_sync_user'); }catch(e){}
  }

  // ── TEAM CODE GENERATOR ────────────────────────────────
  function _generateTeamCode(teamName){
    var prefix = teamName.replace(/[^A-Za-z]/g,'').toUpperCase().slice(0,7);
    if(prefix.length < 3) prefix = 'TEAM';
    var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no ambiguous chars
    var suffix = '';
    for(var i=0; i<4; i++) suffix += chars[Math.floor(Math.random()*chars.length)];
    return prefix + '-' + suffix;
  }

  // ── CREATE TEAM (Coach) ────────────────────────────────
  function createTeam(coachName, teamName, colors){
    if(!_firebaseReady) return Promise.reject('Firebase not initialized');

    var teamCode = _generateTeamCode(teamName);
    var odellId = 'u_' + Date.now() + '_' + Math.random().toString(36).slice(2,6);

    var teamRef = _db.collection('teams').doc(teamCode);

    return teamRef.get().then(function(doc){
      // Extremely unlikely collision, but check
      if(doc.exists) return createTeam(coachName, teamName, colors);

      var batch = _db.batch();

      // Create team config
      batch.set(teamRef, {
        name: teamName,
        createdBy: odellId,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        colors: colors || { primary: '#8b0000', secondary: '#5a0000' }
      });

      // Add coach as first member
      batch.set(teamRef.collection('members').doc(odellId), {
        name: coachName,
        role: 'head_coach',
        position: null,
        joinedAt: firebase.firestore.FieldValue.serverTimestamp()
      });

      // Create empty playbook doc
      batch.set(teamRef.collection('data').doc('playbook'), {
        plays: [],
        formations: [],
        gamePlans: [],
        roster: [],
        filmRoom: [],
        updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
        updatedBy: odellId
      });

      return batch.commit().then(function(){
        _currentUser = {
          id: odellId,
          name: coachName,
          role: 'head_coach',
          position: null,
          teamCode: teamCode
        };
        _saveSession();
        return { teamCode: teamCode, user: _currentUser };
      });
    });
  }

  // ── JOIN TEAM (Player/Coach) ───────────────────────────
  function joinTeam(teamCode, memberName, role, position){
    if(!_firebaseReady) return Promise.reject('Firebase not initialized');
    teamCode = teamCode.toUpperCase().trim();
    role = role || 'player';

    var teamRef = _db.collection('teams').doc(teamCode);

    return teamRef.get().then(function(doc){
      if(!doc.exists) throw new Error('Team not found. Check the code and try again.');

      var odellId = 'u_' + Date.now() + '_' + Math.random().toString(36).slice(2,6);

      return teamRef.collection('members').doc(odellId).set({
        name: memberName,
        role: role,
        position: position || null,
        joinedAt: firebase.firestore.FieldValue.serverTimestamp()
      }).then(function(){
        _currentUser = {
          id: odellId,
          name: memberName,
          role: role,
          position: position || null,
          teamCode: teamCode
        };
        _teamData = doc.data();
        _saveSession();
        return { teamCode: teamCode, teamName: doc.data().name, user: _currentUser };
      });
    });
  }

  // ── PUSH PLAYBOOK (Coach → Cloud) ─────────────────────
  function pushPlaybook(data){
    if(!isConnected()) return Promise.reject('Not connected to a team');
    if(_currentUser.role === 'player' || _currentUser.role === 'parent') return Promise.reject('Only coaches can push playbook data');

    var teamRef = _db.collection('teams').doc(_currentUser.teamCode);
    return teamRef.collection('data').doc('playbook').set({
      plays: data.plays || [],
      formations: data.formations || [],
      gamePlans: data.gamePlans || [],
      roster: data.roster || [],
      filmRoom: data.filmRoom || [],
      events: data.events || [],
      updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
      updatedBy: _currentUser.id
    }, { merge: false }).then(function(){
      return { success: true, timestamp: new Date().toISOString() };
    });
  }

  // ── PULL PLAYBOOK (Cloud → Local) ─────────────────────
  function pullPlaybook(){
    if(!isConnected()) return Promise.reject('Not connected to a team');

    var teamRef = _db.collection('teams').doc(_currentUser.teamCode);
    return teamRef.collection('data').doc('playbook').get().then(function(doc){
      if(!doc.exists) return { plays:[], formations:[], gamePlans:[], roster:[], filmRoom:[], events:[] };
      var d = doc.data();
      return {
        plays: d.plays || [],
        formations: d.formations || [],
        gamePlans: d.gamePlans || [],
        roster: d.roster || [],
        filmRoom: d.filmRoom || [],
        events: d.events || []
      };
    });
  }

  // ── SYNC PLAYER COMPLETIONS ────────────────────────────
  function pushCompletions(completions){
    // completions = { [assignmentId]: { done: true, note: "my notes", updatedAt: iso } }
    if(!isConnected()) return Promise.reject('Not connected to a team');

    var teamRef = _db.collection('teams').doc(_currentUser.teamCode);
    return teamRef.collection('completions').doc(_currentUser.id).set(
      completions,
      { merge: true }
    );
  }

  // ── GET ALL COMPLETIONS (Coach views) ──────────────────
  function getAllCompletions(){
    if(!isConnected()) return Promise.reject('Not connected to a team');
    if(_currentUser.role === 'player') return Promise.reject('Only coaches can view all completions');

    var teamRef = _db.collection('teams').doc(_currentUser.teamCode);
    return teamRef.collection('completions').get().then(function(snapshot){
      var result = {};
      snapshot.forEach(function(doc){
        result[doc.id] = doc.data();
      });
      return result;
    });
  }

  // ── GET TEAM MEMBERS ───────────────────────────────────
  function getTeamMembers(){
    if(!isConnected()) return Promise.reject('Not connected to a team');

    var teamRef = _db.collection('teams').doc(_currentUser.teamCode);
    return teamRef.collection('members').get().then(function(snapshot){
      var members = [];
      snapshot.forEach(function(doc){
        members.push(Object.assign({ id: doc.id }, doc.data()));
      });
      return members;
    });
  }

  // ── REMOVE TEAM MEMBER ─────────────────────────────────
  function removeMember(memberId){
    if(!isConnected()) return Promise.reject('Not connected to a team');
    if(_currentUser.role !== 'head_coach') return Promise.reject('Only head coach can remove members');

    var teamRef = _db.collection('teams').doc(_currentUser.teamCode);
    return teamRef.collection('members').doc(memberId).delete();
  }

  // ── REAL-TIME LISTENER (for future Phase 2) ────────────
  function listenForPlaybookUpdates(callback){
    if(!isConnected()) return null;

    var teamRef = _db.collection('teams').doc(_currentUser.teamCode);
    var unsub = teamRef.collection('data').doc('playbook').onSnapshot(function(doc){
      if(doc.exists) callback(doc.data());
    });
    _listeners.push(unsub);
    return unsub;
  }

  function _cleanupListeners(){
    _listeners.forEach(function(unsub){ try{ unsub(); }catch(e){} });
    _listeners = [];
  }

  // ── LEAVE TEAM ─────────────────────────────────────────
  function leaveTeam(){
    if(!isConnected()) return Promise.resolve();

    var teamRef = _db.collection('teams').doc(_currentUser.teamCode);
    return teamRef.collection('members').doc(_currentUser.id).delete().then(function(){
      clearSession();
    });
  }

  // ── PUBLIC API ─────────────────────────────────────────
  return {
    init: init,
    isReady: isReady,
    isConnected: isConnected,
    currentUser: currentUser,
    teamData: teamData,

    createTeam: createTeam,
    joinTeam: joinTeam,
    leaveTeam: leaveTeam,
    clearSession: clearSession,

    pushPlaybook: pushPlaybook,
    pullPlaybook: pullPlaybook,

    pushCompletions: pushCompletions,
    getAllCompletions: getAllCompletions,

    getTeamMembers: getTeamMembers,
    removeMember: removeMember,

    listenForPlaybookUpdates: listenForPlaybookUpdates
  };

})();
