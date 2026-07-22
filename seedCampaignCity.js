import { initializeApp } from 'firebase/app';
import { getFirestore, doc, setDoc, writeBatch, collection } from 'firebase/firestore';
import fs from 'fs';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { resolveChannel, getFullUploads } = require('./youtubeHarvest.js');

const CONFIG = {
  collections: {
    campaigns: 'campaigns',
    farms: 'farms',
    tasks: 'tasks',
  },
  city: {
    id: 'city-01',
    name: 'Grace Fields',
    country: 'NG',
  },
  campaignCount: 5,             // Campaigns inside the City
  farmsPerCampaign: 10,         // Farms inside each Campaign (5 x 10 = 50 total)
  tasksPerFarm: 5,              // Tasks inside each Farm, each tied to one video
  gemReward: 5,                 // GEM COIN reward per task -- 5.00 GEM (500 cents)
  youtubeChannel: '@BreadOfLifeQuotes',
};

// 50 Beautiful realistic farm names with no seed/demo markers
const farmNames = [
  "Whispering Pines Homestead", "Emerald Valley Orchard", "Golden Sun Vineyard", "Sweetwater Organic Meadow",
  "Blueberry Hill Patch", "Oak Ridge Ranch", "Willow Creek Apiary", "Sunny Slope Lavender Farm",
  "Maple Grove Sugarhouse", "Hidden Springs Trout Farm", "Cloverdale Dairy", "Windy Acres Poultry Farm",
  "Apple Blossom Orchard", "Wildflower Honey Sanctuary", "Red Barn Goat Dairy", "Cedar Creek Alpaca Ranch",
  "Riverbend Berry Farm", "Hazelnut Hollow Grove", "Sunflower Fields", "Pecan Valley Grove",
  "Mountain Crest Yak Farm", "Serenity Herb Garden", "Highland Cattle Co-op", "Brambleberry Bramble",
  "Starlight Organic Gardens", "Meadow Brook Mushroom Farm", "Dewy Morning Lavender", "Copper Creek Farm",
  "Fox Hollow Fig Orchard", "Morning Dew Farm", "Sylvan Grove Mushroom Farm", "Autumn Harvest Farm",
  "Spicewood Farm", "Cranberry Bog Haven", "Old Mill Grist", "Pleasant Hill Farm",
  "Stone Wall Pastures", "Whispering Winds Farm", "Eldersberry Glen", "Hidden Valley Greenhouse",
  "Shady Oak Ranch", "Summer Breeze Orchard", "Rose Petal Farm", "Green Meadows Ranch",
  "Spring Blossom Farm", "Harvest Moon Vineyard", "Feathered Nest Poultry", "Birchwood Apiary",
  "Echo Ridge Ranch", "Blue River Fish Hatchery"
];

// Realistic farm descriptions
function getFarmDescription(name) {
  return `A beautiful, sustainable homestead specializing in clean organic practices and premium local cultivation in ${CONFIG.city.name}.`;
}

async function run() {
  console.log('--- Starting Production Seeding Script via Client SDK ---');

  // Load config
  if (!fs.existsSync('./firebase-applet-config.json')) {
    throw new Error('firebase-applet-config.json not found!');
  }
  const firebaseConfig = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf8'));
  
  const app = initializeApp(firebaseConfig);
  const db = firebaseConfig.firestoreDatabaseId 
    ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
    : getFirestore(app);

  console.log(`Initialized Client SDK for Project: ${firebaseConfig.projectId}`);

  // 1. Harvest real videos from YouTube channel keylessly
  console.log(`Harvesting YouTube channel uploads for: ${CONFIG.youtubeChannel}`);
  let harvestedVideos = [];
  try {
    const channelInfo = await resolveChannel(CONFIG.youtubeChannel);
    console.log(`Resolved channel: ${channelInfo.name} (${channelInfo.channelId})`);
    
    const videos = await getFullUploads(channelInfo.channelId, { tab: 'videos', maxResults: 15 });
    let shorts = [];
    try {
      shorts = await getFullUploads(channelInfo.channelId, { tab: 'shorts', maxResults: 15 });
    } catch (e) {
      console.warn('Could not fetch shorts, using videos only');
    }

    const combined = [...videos, ...shorts];
    
    // Transform to Firestore schema format
    harvestedVideos = combined.map(v => {
      let durationSeconds = 45;
      if (v.durationText) {
        const parts = v.durationText.split(':').map(Number);
        if (parts.length === 2) durationSeconds = parts[0] * 60 + parts[1];
        else if (parts.length === 3) durationSeconds = parts[0] * 3600 + parts[1] * 60 + parts[2];
      }

      return {
        id: v.videoId,
        video_id: v.videoId,
        canonical_url: v.sourceUrl,
        title: v.title,
        description: v.descriptionPreview || 'Watch and reflect.',
        published_at: new Date().toISOString(),
        duration_seconds: durationSeconds,
        video_type: v.classification === 'short' ? 'short' : 'video',
        status: 'available',
        channel_id: channelInfo.channelId,
        channel_title: channelInfo.name,
        thumbnails: {
          default: { url: v.thumbnailUrl || '' },
          medium: { url: v.thumbnailUrl || '' },
          high: { url: v.thumbnailUrl || '' }
        },
        view_count: 1500,
        like_count: 120,
        comment_count: 10,
        last_sync_at: new Date().toISOString(),
        is_hidden: false
      };
    });

    console.log(`Successfully harvested ${harvestedVideos.length} real videos from YouTube!`);
    if (harvestedVideos.length === 0) {
      throw new Error("No videos found on channel");
    }

  } catch (err) {
    console.error('Error harvesting real YouTube videos:', err);
    harvestedVideos = [];
  }

  // Write harvested videos to youtube_videos collection
  console.log('Writing harvested videos to Firestore...');
  let videoBatch = writeBatch(db);
  harvestedVideos.forEach(v => {
    const ref = doc(db, 'youtube_videos', v.id);
    videoBatch.set(ref, v);
  });
  await videoBatch.commit();
  console.log('Videos successfully synced in Firestore!');

  // 2. Generate 5 Campaigns representing Districts/Zones in "Grace Fields"
  console.log(`Generating ${CONFIG.campaignCount} Campaigns inside Campaign City: ${CONFIG.city.name}`);
  const campaigns = [
    { id: 'camp-01', title: `${CONFIG.city.name} - Sunrise District`, theme: 'sunset', color: '#E65100' },
    { id: 'camp-02', title: `${CONFIG.city.name} - Whispering Meadows`, theme: 'default', color: '#2E7D32' },
    { id: 'camp-03', title: `${CONFIG.city.name} - Harvest Valley`, theme: 'default', color: '#1B5E20' },
    { id: 'camp-04', title: `${CONFIG.city.name} - Green Haven`, theme: 'default', color: '#4CAF50' },
    { id: 'camp-05', title: `${CONFIG.city.name} - Serene Orchards`, theme: 'retro', color: '#311B92' },
  ];

  let campaignBatch = writeBatch(db);
  const campaignIds = [];

  campaigns.forEach((c) => {
    campaignIds.push(c.id);
    const ref = doc(db, CONFIG.collections.campaigns, c.id);
    campaignBatch.set(ref, {
      id: c.id,
      title: c.title,
      description: `A beautiful visual district inside ${CONFIG.city.name} featuring customized soil, water cycles, and specialized crops.`,
      status: 'published',
      created_by: 'system_seeder',
      starts_at: new Date().toISOString(),
      ends_at: new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString(),
      visual_theme: c.theme,
      accent_color: c.color,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      attached_farm_ids: [] // will populate programmatically
    });
  });
  await campaignBatch.commit();
  console.log('Campaigns seeded successfully.');

  // 3. Generate 50 Farms (10 per Campaign)
  console.log(`Generating 50 Farms (10 per Campaign District)...`);
  const farms = [];
  let farmBatch = writeBatch(db);

  for (let i = 0; i < 50; i++) {
    const farmId = `farm-${String(i + 1).padStart(2, '0')}`;
    const campId = campaigns[Math.floor(i / 10)].id;
    const name = farmNames[i];

    const farmDoc = {
      id: farmId,
      title: name,
      description: getFarmDescription(name),
      gem_price: 1000 + (i * 100), // 10.00 GEM up to 14.90 GEM
      capacity_limit: 100,
      supply_limit: 500,
      status: 'published',
      attached_campaign_ids: [campId],
      expected_activity_level: i % 3 === 0 ? 'high' : i % 3 === 1 ? 'medium' : 'low',
      ownership_count: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    farms.push(farmDoc);
    const ref = doc(db, CONFIG.collections.farms, farmId);
    farmBatch.set(ref, farmDoc);
  }
  await farmBatch.commit();
  console.log('Farms seeded successfully.');

  // Update Campaigns with their respective Farm placements
  console.log('Updating Campaigns with Farm placements...');
  let updateCampaignBatch = writeBatch(db);
  campaigns.forEach(c => {
    const campaignFarms = farms.filter(f => f.attached_campaign_ids.includes(c.id)).map(f => f.id);
    const ref = doc(db, CONFIG.collections.campaigns, c.id);
    updateCampaignBatch.update(ref, { attached_farm_ids: campaignFarms });
  });
  await updateCampaignBatch.commit();
  console.log('Campaign placements updated.');

  // 4. Generate 5 Tasks per Farm (250 Tasks total)
  console.log(`Generating 250 Tasks (5 per Farm, each tied to a real YouTube video)...`);
  
  // Use chunks of 100 tasks because Firestore batch limit is 500 writes
  let taskCount = 0;
  let batch = writeBatch(db);

  for (let fIdx = 0; fIdx < farms.length; fIdx++) {
    const farm = farms[fIdx];
    const campId = farm.attached_campaign_ids[0];

    for (let tIdx = 0; tIdx < CONFIG.tasksPerFarm; tIdx++) {
      const taskId = `task_${farm.id}_${tIdx + 1}`;
      
      // Select video from harvested list
      const video = harvestedVideos[(fIdx * CONFIG.tasksPerFarm + tIdx) % harvestedVideos.length];

      const taskDoc = {
        id: taskId,
        campaign_id: campId,
        farm_id: farm.id,
        current_version: 1,
        title: `Calm Reflection - ${video.title.slice(0, 45)}`,
        instructions: `Take a quiet moment to absorb the wisdom of this reading. Watch for at least 45 seconds to secure verification.`,
        reward_cents: CONFIG.gemReward * 100, // 5.00 GEM
        max_completions: 1000,
        completions_count: 0,
        status: 'published',
        proof_types: ['none'],
        repeat_type: 'once',
        cooldown_seconds: null,
        max_completions_per_user: 1,
        expires_at: null,
        locked: true,
        verification_method: 'webhook',
        verification_config: {
          youtube_url: video.canonical_url,
          video_id: video.id,
          min_watch_seconds: 45,
          seek_tolerance_seconds: 3,
          focus_rule_enabled: true,
          replay_rule_enabled: false,
          shared_secret: `sec_tok_${Math.floor(Math.random() * 899999 + 100000)}`
        },
        verification_timeout_seconds: 3600,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      const ref = doc(db, CONFIG.collections.tasks, taskId);
      batch.set(ref, taskDoc);
      taskCount++;

      // Commit and renew batch if limit reached
      if (taskCount % 400 === 0) {
        await batch.commit();
        batch = writeBatch(db);
      }
    }
  }

  // Commit remaining
  if (taskCount % 400 !== 0) {
    await batch.commit();
  }

  console.log(`Successfully seeded ${taskCount} tasks in total!`);
  console.log('--- Production Seeding Complete! ---');
}

run().catch(console.error);
