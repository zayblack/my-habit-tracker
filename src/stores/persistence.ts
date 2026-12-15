import { ref } from 'vue';
import { openDB } from 'idb';
import type { DBSchema, IDBPDatabase } from 'idb';
import type { HunterState, Habit, HabitCompletion, Shadow, Gate, GateProgress, GateKey } from '../types';

interface HabitTrackerDB extends DBSchema {
  hunter: {
    key: string;
    value: HunterState;
  };
  habits: {
    key: string;
    value: Habit;
  };
  completions: {
    key: string;
    value: HabitCompletion;
  };
  shadows: {
    key: string;
    value: Shadow;
  };
  gates: {
    key: string;
    value: Gate;
  };
  gateProgress: {
    key: string;
    value: GateProgress;
  };
  gateKeys: {
    key: string;
    value: GateKey;
  };
}

function getStore(tx: any, name: string): any {
  const store = tx.store(name);
  if (!store) throw new Error(`Object store ${name} not found`);
  return store;
}

let dbInstance: IDBPDatabase<HabitTrackerDB> | null = null;

async function getDB(): Promise<IDBPDatabase<HabitTrackerDB>> {
  if (dbInstance) return dbInstance;
  
  dbInstance = await openDB<HabitTrackerDB>('solo-leveling-habits', 2, {
    upgrade(db, oldVersion) {
      if (oldVersion < 1) {
        db.createObjectStore('hunter');
        db.createObjectStore('habits', { keyPath: 'id' });
        db.createObjectStore('completions', { keyPath: 'id' });
        db.createObjectStore('shadows', { keyPath: 'id' });
      }
      if (oldVersion < 2) {
        db.createObjectStore('gates', { keyPath: 'id' });
        db.createObjectStore('gateProgress', { keyPath: 'gateId' });
        db.createObjectStore('gateKeys', { keyPath: 'id' });
      }
    },
  });
  
  return dbInstance;
}

export function usePersistence() {
  const isLoaded = ref(false);
  const isSaving = ref(false);

  async function loadAll(): Promise<{
    hunter: HunterState | null;
    habits: Habit[];
    completions: HabitCompletion[];
    shadows: Shadow[];
    gates: Gate[];
    gateProgress: GateProgress[];
    gateKeys: GateKey[];
  }> {
    isLoaded.value = false;
    
    const db = await getDB();
    
    const [hunter, habits, completions, shadows, gates, gateProgress, gateKeys] = await Promise.all([
      db.get('hunter', 'main'),
      db.getAll('habits'),
      db.getAll('completions'),
      db.getAll('shadows'),
      db.getAll('gates'),
      db.getAll('gateProgress'),
      db.getAll('gateKeys'),
    ]);
    
    isLoaded.value = true;
    
    return {
      hunter: hunter || null,
      habits: habits || [],
      completions: completions || [],
      shadows: shadows || [],
      gates: gates || [],
      gateProgress: gateProgress || [],
      gateKeys: gateKeys || [],
    };
  }

  async function saveAll(data: {
    hunter?: HunterState;
    habits?: Habit[];
    completions?: HabitCompletion[];
    shadows?: Shadow[];
    gates?: Gate[];
    gateProgress?: GateProgress[];
    gateKeys?: GateKey[];
  }) {
    isSaving.value = true;
    
    const db = await getDB();
    const tx = db.transaction(['hunter', 'habits', 'completions', 'shadows', 'gates', 'gateProgress', 'gateKeys'], 'readwrite');
    
    const promises: Promise<unknown>[] = [];
    if (data.hunter) {
      const store = getStore(tx, 'hunter');
      promises.push(store.put(data.hunter, 'main'));
    }
    if (data.habits) {
      const store = getStore(tx, 'habits');
      for (const habit of data.habits) {
        promises.push(store.put(habit));
      }
    }
    if (data.completions) {
      const store = getStore(tx, 'completions');
      for (const completion of data.completions) {
        promises.push(store.put(completion));
      }
    }
    if (data.shadows) {
      const store = getStore(tx, 'shadows');
      for (const shadow of data.shadows) {
        promises.push(store.put(shadow));
      }
    }
    if (data.gates) {
      const store = getStore(tx, 'gates');
      for (const gate of data.gates) {
        promises.push(store.put(gate));
      }
    }
    if (data.gateProgress) {
      const store = getStore(tx, 'gateProgress');
      for (const progress of data.gateProgress) {
        promises.push(store.put(progress));
      }
    }
    if (data.gateKeys) {
      const store = getStore(tx, 'gateKeys');
      for (const key of data.gateKeys) {
        promises.push(store.put(key));
      }
    }
    
    await Promise.all(promises);
    await tx.done;
    isSaving.value = false;
  }

  async function saveHunter(hunter: HunterState) {
    const db = await getDB();
    await db.put('hunter', hunter, 'main');
  }

  async function saveHabits(habits: Habit[]) {
    const db = await getDB();
    const tx = db.transaction('habits', 'readwrite');
    const store = getStore(tx, 'habits');
    for (const habit of habits) {
      await store.put(habit);
    }
    await tx.done;
  }

  async function saveCompletions(completions: HabitCompletion[]) {
    const db = await getDB();
    const tx = db.transaction('completions', 'readwrite');
    const store = getStore(tx, 'completions');
    for (const completion of completions) {
      await store.put(completion);
    }
    await tx.done;
  }

  async function saveShadows(shadows: Shadow[]) {
    const db = await getDB();
    const tx = db.transaction('shadows', 'readwrite');
    const store = getStore(tx, 'shadows');
    for (const shadow of shadows) {
      await store.put(shadow);
    }
    await tx.done;
  }

  async function clearAll() {
    isSaving.value = true;
    const db = await getDB();
    await Promise.all([
      db.clear('hunter'),
      db.clear('habits'),
      db.clear('completions'),
      db.clear('shadows'),
    ]);
    isSaving.value = false;
  }

  return {
    isLoaded,
    isSaving,
    loadAll,
    saveAll,
    saveHunter,
    saveHabits,
    saveCompletions,
    saveShadows,
    clearAll,
  };
}