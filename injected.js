// Main quest completion logic - injected into the page context

(function() {
  'use strict';
  
  console.log('Discord Quest Completer - Injected script loaded');

  // Quest task types we can spoof without requiring real downloads/installs
  const SUPPORTED_TASKS = new Set([
    'WATCH_VIDEO',
    'WATCH_VIDEO_ON_MOBILE',
    'PLAY_ON_DESKTOP',
    'STREAM_ON_DESKTOP',
    'PLAY_ACTIVITY'
  ]);

  function pickFirstValid(values, predicate = Boolean) {
    return values.find((value) => predicate(value));
  }

  function isSnowflake(value) {
    if (typeof value === 'number') return Number.isFinite(value);
    if (typeof value === 'string') return /^\d+$/.test(value.trim());
    return false;
  }

  function resolveApplicationMetadata(quest, taskData) {
    const task = taskData?.task || {};
    const applicationSegments = [
      quest.config?.application,
      task.application,
      task.targetApplication
    ].filter(Boolean);

    const applicationId = pickFirstValid([
      quest.config?.applicationId,
      quest.config?.application_id,
      quest.config?.application?.id,
      quest.config?.application?.applicationId,
      quest.config?.application?.application_id,
      taskData?.applicationId,
      taskData?.application_id,
      taskData?.targetApplicationId,
      taskData?.target_application_id,
      taskData?.application?.id,
      taskData?.application?.applicationId,
      taskData?.application?.application_id,
      task.applicationId,
      task.application_id,
      task.targetApplicationId,
      task.target_application_id,
      task.application?.id,
      task.application?.applicationId,
      task.application?.application_id,
      applicationSegments[0]?.id,
      applicationSegments[0]?.applicationId,
      applicationSegments[0]?.application_id
    ], isSnowflake);

    const applicationName = pickFirstValid([
      quest.config?.applicationName,
      quest.config?.application?.name,
      taskData?.applicationName,
      taskData?.application?.name,
      task.applicationName,
      task.application?.name,
      applicationSegments[0]?.name,
      quest.config?.messages?.questName
    ]);

    return {
      applicationId,
      applicationName: applicationName || 'Unknown App'
    };
  }

  function toNumber(value) {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string' && /^\d+(\.\d+)?$/.test(value.trim())) return Number(value);
    return undefined;
  }

  // Resolve how many seconds the desktop quest actually needs, covering new field names Discord uses
  function resolveDesktopSecondsNeeded(taskData, quest, fallback = 900) {
    const rawCandidates = [
      ['taskData.target', taskData?.target],
      ['taskData.targetSeconds', taskData?.targetSeconds],
      ['taskData.durationSeconds', taskData?.durationSeconds],
      ['taskData.requiredSeconds', taskData?.requiredSeconds],
      ['taskData.duration', taskData?.duration],
      ['taskData.requiredMinutes*60', typeof taskData?.requiredMinutes === 'number' ? taskData.requiredMinutes * 60 : undefined],
      ['taskData.requiredDuration.seconds', taskData?.requiredDuration?.seconds],
      ['taskData.requiredDuration.minutes*60', typeof taskData?.requiredDuration?.minutes === 'number' ? taskData.requiredDuration.minutes * 60 : undefined],
      ['taskData.goalSeconds', taskData?.goalSeconds],
      ['taskData.playDurationSeconds', taskData?.playDurationSeconds],
      ['taskData.timeRequirementSeconds', taskData?.timeRequirementSeconds],
      ['taskData.timeRequirement.seconds', taskData?.timeRequirement?.seconds],
      ['taskData.timeRequirement.minutes*60', typeof taskData?.timeRequirement?.minutes === 'number' ? taskData.timeRequirement.minutes * 60 : undefined],
      ['taskData.requiredDurationSeconds', taskData?.requiredDurationSeconds],
      ['task.target', taskData?.task?.target],
      ['task.targetSeconds', taskData?.task?.targetSeconds],
      ['task.durationSeconds', taskData?.task?.durationSeconds],
      ['task.requiredSeconds', taskData?.task?.requiredSeconds],
      ['task.duration', taskData?.task?.duration],
      ['task.requiredMinutes*60', typeof taskData?.task?.requiredMinutes === 'number' ? taskData.task.requiredMinutes * 60 : undefined],
      ['task.requiredDuration.seconds', taskData?.task?.requiredDuration?.seconds],
      ['task.requiredDuration.minutes*60', typeof taskData?.task?.requiredDuration?.minutes === 'number' ? taskData.task.requiredDuration.minutes * 60 : undefined],
      ['task.goalSeconds', taskData?.task?.goalSeconds],
      ['task.playDurationSeconds', taskData?.task?.playDurationSeconds],
      ['task.timeRequirementSeconds', taskData?.task?.timeRequirementSeconds],
      ['task.timeRequirement.seconds', taskData?.task?.timeRequirement?.seconds],
      ['task.timeRequirement.minutes*60', typeof taskData?.task?.timeRequirement?.minutes === 'number' ? taskData.task.timeRequirement.minutes * 60 : undefined],
      ['task.requiredDurationSeconds', taskData?.task?.requiredDurationSeconds],
      ['config.applicationRunRequirementSeconds', quest.config?.applicationRunRequirementSeconds],
      ['config.applicationRunRequirementMinutes*60', typeof quest.config?.applicationRunRequirementMinutes === 'number' ? quest.config.applicationRunRequirementMinutes * 60 : undefined],
      ['config.applicationRunRequirement.seconds', quest.config?.applicationRunRequirement?.seconds],
      ['config.applicationRunRequirement.minutes*60', typeof quest.config?.applicationRunRequirement?.minutes === 'number' ? quest.config.applicationRunRequirement.minutes * 60 : undefined],
      ['config.applicationRunRequirement.durationSeconds', quest.config?.applicationRunRequirement?.durationSeconds],
      ['config.applicationRunTimeSeconds', quest.config?.applicationRunTimeSeconds],
      ['config.runDurationSeconds', quest.config?.runDurationSeconds],
      ['config.questDurationSeconds', quest.config?.questDurationSeconds],
      ['config.runtimeSeconds', quest.config?.runtimeSeconds],
      ['config.runTimeSeconds', quest.config?.runTimeSeconds],
      ['config.requiredSeconds', quest.config?.requiredSeconds],
      ['config.requiredDurationSeconds', quest.config?.requiredDurationSeconds],
      ['config.playDurationSeconds', quest.config?.playDurationSeconds]
    ];

    const candidates = rawCandidates
      .map(([label, value]) => [label, toNumber(value)])
      .filter(([, value]) => Number.isFinite(value) && value > 0);

    const resolved = candidates.length ? candidates[0][1] : fallback;

    console.log('⏱️ Duration candidates (seconds):', candidates.map(([k, v]) => `${k}=${v}`));
    if (!candidates.length) {
      console.log(`⏱️ Using fallback desktop duration: ${fallback} seconds (no matching fields found)`);
    }

    return resolved;
  }

  function logDesktopDebug(taskData, quest) {
    console.log('🧩 taskData:', JSON.stringify(taskData, null, 2));
    console.log('🧩 quest.config:', JSON.stringify(quest.config, null, 2));
  }

  function getDesktopProgressSeconds(userStatus) {
    const progressObj = userStatus?.progress?.PLAY_ON_DESKTOP;
    if (typeof progressObj?.value === 'number') return progressObj.value;
    if (typeof userStatus?.streamProgressSeconds === 'number') return userStatus.streamProgressSeconds;
    return 0;
  }
  
  // Listen for the custom event from content script
  window.addEventListener('runQuestCompleter', async function() {
    await runQuestCompleter();
  });
  
  async function runQuestCompleter() {
    try {
      console.log('🔍 Searching for Discord webpack modules...');
      
      // Get webpack require
      delete window.$;
      let wpRequire = window.webpackChunkdiscord_app.push([
        [Symbol()], 
        {}, 
        r => r
      ]);
      window.webpackChunkdiscord_app.pop();
      
      // Find necessary stores and modules
      const ApplicationStreamingStore = Object.values(wpRequire.c)
        .find(x => x?.exports?.Z?.__proto__?.getStreamerActiveStreamMetadata)
        ?.exports?.Z;
      
      const RunningGameStore = Object.values(wpRequire.c)
        .find(x => x?.exports?.ZP?.getRunningGames)
        ?.exports?.ZP;
      
      const QuestsStore = Object.values(wpRequire.c)
        .find(x => x?.exports?.Z?.__proto__?.getQuest)
        ?.exports?.Z;
      
      const FluxDispatcher = Object.values(wpRequire.c)
        .find(x => x?.exports?.Z?.__proto__?.flushWaitQueue)
        ?.exports?.Z;
      
      const api = Object.values(wpRequire.c)
        .find(x => x?.exports?.tn?.get)
        ?.exports?.tn;
      
      if (!QuestsStore || !FluxDispatcher) {
        console.error('❌ Failed to find required Discord modules');
        return;
      }
      
      console.log('✅ Found Discord modules');
      
      // Find active quest
      const quest = [...QuestsStore.quests.values()].find(
        x => x.userStatus?.enrolledAt && 
             !x.userStatus?.completedAt && 
             new Date(x.config.expiresAt).getTime() > Date.now()
      );
      
      if (!quest) {
        console.log('❌ No active quests found. Please accept a quest first!');
        return;
      }
      
      console.log(`📋 Found quest: ${quest.config.messages.questName}`);
      console.log(`🎯 Quest ID: ${quest.id}`);
      
      // Get quest config
      const taskConfig = quest.config.taskConfigV2 || quest.config.taskConfig;
      if (!taskConfig) {
        console.error('❌ Quest has no task configuration');
        return;
      }
      
      const taskEntries = Object.entries(taskConfig.tasks || {});
      if (!taskEntries.length) {
        console.error('❌ Quest is missing task entries');
        return;
      }

      const [taskName, taskData] = taskEntries[0];
      
      console.log(`📝 Task type: ${taskName}`);
      
      // Handle different quest types
      if (taskName === 'WATCH_VIDEO' || taskName === 'WATCH_VIDEO_ON_MOBILE') {
        await completeVideoQuest(quest, taskData, api, FluxDispatcher);
      } else if (taskName === 'PLAY_ON_DESKTOP') {
        await completeDesktopQuest(quest, taskData, RunningGameStore, FluxDispatcher, api);
      } else if (taskName === 'STREAM_ON_DESKTOP') {
        await completeStreamQuest(quest, taskData, ApplicationStreamingStore, FluxDispatcher);
      } else if (taskName === 'PLAY_ACTIVITY') {
        await completeActivityQuest(quest, taskData, api);
      } else {
        console.log(`⚠️ Unsupported quest type: ${taskName}`);
      }
      
    } catch (error) {
      console.error('❌ Error running quest completer:', error);
    }
  }
  
  // Video quest completion
  async function completeVideoQuest(quest, taskData, api, FluxDispatcher) {
    console.log('🎬 Starting video quest...');
    
    const videoUrl = taskData.task.contentId;
    const duration = taskData.task.durationSeconds;
    
    console.log(`⏱️ Video duration: ${duration} seconds`);
    console.log('⚡ Fast-forwarding video...');
    
    // Send heartbeat with completed progress
    const progressSteps = 10;
    for (let i = 1; i <= progressSteps; i++) {
      const progress = Math.floor((i / progressSteps) * duration);
      
      await api.post({
        url: `/quests/${quest.id}/video-progress`,
        body: {
          content_id: videoUrl,
          seconds_watched: progress
        }
      });
      
      console.log(`📹 Progress: ${progress}/${duration} seconds`);
      await sleep(200);
    }
    
    console.log('✅ Video quest completed!');
  }
  
  // Desktop game quest completion
  async function completeDesktopQuest(quest, taskData, RunningGameStore, FluxDispatcher, api) {
    console.log('🎮 Starting desktop game quest...');
    const { applicationId, applicationName } = resolveApplicationMetadata(quest, taskData);

    const secondsNeeded = resolveDesktopSecondsNeeded(taskData, quest);
    const initialProgress = getDesktopProgressSeconds(quest.userStatus);
    const remainingSeconds = Math.max(secondsNeeded - initialProgress, 0);

    logDesktopDebug(taskData, quest);
    
    console.log(`🎯 Game: ${applicationName}`);
    console.log(`⏱️ Time needed: ${secondsNeeded} seconds (${Math.ceil(secondsNeeded / 60)} minutes)`);
    console.log(`⏳ Progress so far: ${initialProgress}/${secondsNeeded} seconds (${Math.max(remainingSeconds, 0)} seconds left)`);

    if (remainingSeconds <= 0) {
      console.log('✅ Quest already meets the required time; waiting for Discord to confirm completion.');
      return;
    }
    
    // Fetch application data
    const res = await api.get({
      url: `/applications/public?application_ids=${encodeURIComponent(applicationId)}`
    });
    
    const appData = res.body?.[0];
    if (!appData) {
      console.error('❌ Unable to fetch application metadata. Discord API returned no entries.');
      return;
    }
    const exeName = appData.executables?.find(x => x.os === 'win32')?.name.replace('>', '') || `${applicationName}.exe`;
    
    const pid = Math.floor(Math.random() * 30000) + 1000;
    
    const fakeGame = {
      cmdLine: `C:\\Program Files\\${appData.name}\\${exeName}`,
      exeName,
      exePath: `c:/program files/${appData.name.toLowerCase()}/${exeName}`,
      hidden: false,
      isLauncher: false,
      id: applicationId,
      name: appData.name,
      pid: pid,
      pidPath: [pid],
      processName: appData.name,
      start: Date.now()
    };
    
    // Inject fake game
    const realGames = RunningGameStore.getRunningGames();
    const realGetRunningGames = RunningGameStore.getRunningGames;
    const realGetGameForPID = RunningGameStore.getGameForPID;
    
    RunningGameStore.getRunningGames = () => [fakeGame];
    RunningGameStore.getGameForPID = (p) => fakeGame;
    
    FluxDispatcher.dispatch({
      type: 'RUNNING_GAMES_CHANGE',
      removed: realGames,
      added: [fakeGame],
      games: [fakeGame]
    });
    
    console.log('🎮 Game spoofed successfully');
    console.log('⏳ Waiting for quest progress...');
    
    // Monitor progress
    return new Promise((resolve) => {
      const fn = (data) => {
        const progress = getDesktopProgressSeconds(data.userStatus);
        
        console.log(`📊 Quest progress: ${progress}/${secondsNeeded} seconds`);
        
        if (progress >= secondsNeeded) {
          console.log('✅ Desktop quest completed!');
          
          // Restore original functions
          RunningGameStore.getRunningGames = realGetRunningGames;
          RunningGameStore.getGameForPID = realGetGameForPID;
          
          FluxDispatcher.dispatch({
            type: 'RUNNING_GAMES_CHANGE',
            removed: [fakeGame],
            added: [],
            games: []
          });
          
          FluxDispatcher.unsubscribe('QUESTS_SEND_HEARTBEAT_SUCCESS', fn);
          resolve();
        }
      };
      
      FluxDispatcher.subscribe('QUESTS_SEND_HEARTBEAT_SUCCESS', fn);
    });
  }
  
  // Stream quest completion
  async function completeStreamQuest(quest, taskData, ApplicationStreamingStore, FluxDispatcher) {
    console.log('🎥 Starting stream quest...');
    console.log('⚠️ Note: You need at least 1 other person in the voice channel!');
    const { applicationId, applicationName } = resolveApplicationMetadata(quest, taskData);

    if (!applicationId) {
      console.warn('🚫 Stream quest missing application ID. Skipping because we cannot spoof the stream.');
      return;
    }
    const secondsNeeded = quest.config.streamDurationRequirementMinutes * 60;
    const secondsDone = quest.userStatus?.streamProgressSeconds || 0;
    const pid = Math.floor(Math.random() * 30000) + 1000;
    
    console.log(`🎯 App: ${applicationName}`);
    console.log(`⏱️ Time needed: ${Math.ceil((secondsNeeded - secondsDone) / 60)} more minutes`);
    
    // Spoof stream
    const realFunc = ApplicationStreamingStore.getStreamerActiveStreamMetadata;
    ApplicationStreamingStore.getStreamerActiveStreamMetadata = () => ({
      id: applicationId,
      pid,
      sourceName: null
    });
    
    console.log('🎥 Stream spoofed successfully');
    console.log('⏳ Stay in voice channel and wait...');
    
    return new Promise((resolve) => {
      const fn = (data) => {
        const progress = data.userStatus.streamProgressSeconds;
        console.log(`📊 Stream progress: ${progress}/${secondsNeeded} seconds`);
        
        if (progress >= secondsNeeded) {
          console.log('✅ Stream quest completed!');
          ApplicationStreamingStore.getStreamerActiveStreamMetadata = realFunc;
          FluxDispatcher.unsubscribe('QUESTS_SEND_HEARTBEAT_SUCCESS', fn);
          resolve();
        }
      };
      
      FluxDispatcher.subscribe('QUESTS_SEND_HEARTBEAT_SUCCESS', fn);
    });
  }
  
  // Activity quest completion
  async function completeActivityQuest(quest, taskData, api) {
    console.log('🎯 Starting activity quest...');
    console.log('⚠️ Note: You need to be in a voice channel!');
    const { applicationId, applicationName } = resolveApplicationMetadata(quest, taskData);
    const secondsNeeded = taskData.task?.target || 900;
    
    console.log(`🎮 Activity: ${applicationName}`);
    console.log(`⏱️ Time needed: ${secondsNeeded} seconds`);
    
    // This requires being in a voice channel
    // The quest will auto-complete as the activity runs
    console.log('💡 Join a voice channel and start the activity');
    console.log('⏳ The quest will complete automatically');
  }
  
  function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
  
})();
