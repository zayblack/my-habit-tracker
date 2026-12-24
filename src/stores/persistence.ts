import { ref } from 'vue';
import { openDB } from 'idb';
import type { DBSchema, IDBPDatabase } from 'idb';
import type { HunterState, Habit, HabitCompletion, Shadow, Gate, GateProgress, GateKey } from '../types';
import type { SkillTreeState } from '../types/skills';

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
  skills: {
    key: string;
    value: SkillTreeState;
  };
}

function getStore(tx: any, name: string): any {
  const store = tx.objectStore(name);
  if (!store) throw new Error(`Object store ${name} not found`);
  return store;
}

// IndexedDB cannot store Vue reactive proxies; strip reactivity via JSON clone
function toPlain<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

let dbInstance: IDBPDatabase<HabitTrackerDB> | null = null;

async function getDB(): Promise<IDBPDatabase<HabitTrackerDB>> {
  if (dbInstance) return dbInstance;
  
  dbInstance = await openDB<HabitTrackerDB>('solo-leveling-habits', 3, {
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
      if (oldVersion < 3) {
        db.createObjectStore('skills');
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
    skills: SkillTreeState | null;
  }> {
    isLoaded.value = false;
    
    const db = await getDB();
    
    const [hunter, habits, completions, shadows, gates, gateProgress, gateKeys, skills] = await Promise.all([
      db.get('hunter', 'main'),
      db.getAll('habits'),
      db.getAll('completions'),
      db.getAll('shadows'),
      db.getAll('gates'),
      db.getAll('gateProgress'),
      db.getAll('gateKeys'),
      db.get('skills', 'main'),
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
      skills: skills || null,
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
    skills?: SkillTreeState;
  }) {
    isSaving.value = true;
    
    const db = await getDB();
    const tx = db.transaction(
      ['hunter', 'habits', 'completions', 'shadows', 'gates', 'gateProgress', 'gateKeys', 'skills'],
      'readwrite'
    );
    
    const promises: Promise<unknown>[] = [];
    if (data.hunter) {
      const store = getStore(tx, 'hunter');
      promises.push(store.put(toPlain(data.hunter), 'main'));
    }
    if (data.habits) {
      const store = getStore(tx, 'habits');
      // Replace full collection so deletions are persisted too
      store.clear();
      for (const habit of data.habits) {
        promises.push(store.put(toPlain(habit)));
      }
    }
    if (data.completions) {
      const store = getStore(tx, 'completions');
      store.clear();
      for (const completion of data.completions) {
        promises.push(store.put(toPlain(completion)));
      }
    }
    if (data.shadows) {
      const store = getStore(tx, 'shadows');
      store.clear();
      for (const shadow of data.shadows) {
        promises.push(store.put(toPlain(shadow)));
      }
    }
    if (data.gates) {
      const store = getStore(tx, 'gates');
      store.clear();
      for (const gate of data.gates) {
        promises.push(store.put(toPlain(gate)));
      }
    }
    if (data.gateProgress) {
      const store = getStore(tx, 'gateProgress');
      store.clear();
      for (const progress of data.gateProgress) {
        promises.push(store.put(toPlain(progress)));
      }
    }
    if (data.gateKeys) {
      const store = getStore(tx, 'gateKeys');
      store.clear();
      for (const key of data.gateKeys) {
        promises.push(store.put(toPlain(key)));
      }
    }
    if (data.skills) {
      const store = getStore(tx, 'skills');
      promises.push(store.put(toPlain(data.skills), 'main'));
    }
    
    await Promise.all(promises);
    await tx.done;
    isSaving.value = false;
  }

  async function saveHunter(hunter: HunterState) {
    const db = await getDB();
    await db.put('hunter', toPlain(hunter), 'main');
  }

  async function saveHabits(habits: Habit[]) {
    const db = await getDB();
    const tx = db.transaction('habits', 'readwrite');
    const store = getStore(tx, 'habits');
    for (const habit of habits) {
      await store.put(toPlain(habit));
    }
    await tx.done;
  }

  async function saveCompletions(completions: HabitCompletion[]) {
    const db = await getDB();
    const tx = db.transaction('completions', 'readwrite');
    const store = getStore(tx, 'completions');
    for (const completion of completions) {
      await store.put(toPlain(completion));
    }
    await tx.done;
  }

  async function saveShadows(shadows: Shadow[]) {
    const db = await getDB();
    const tx = db.transaction('shadows', 'readwrite');
    const store = getStore(tx, 'shadows');
    for (const shadow of shadows) {
      await store.put(toPlain(shadow));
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
      db.clear('gates'),
      db.clear('gateProgress'),
      db.clear('gateKeys'),
      db.clear('skills'),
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