<script setup lang="ts">
import { computed } from 'vue';
import { useNotificationsStore } from '../../stores/notifications';
import Toast from './Toast.vue';

const notificationsStore = useNotificationsStore();

const notifications = computed(() => notificationsStore.notifications);

function remove(id: string) {
  notificationsStore.remove(id);
}
</script>

<template>
  <div
    class="toast-viewport fixed right-3 left-3 sm:left-auto sm:right-4 z-50 flex flex-col-reverse gap-3 pointer-events-none sm:w-full sm:max-w-sm"
    aria-label="Notifications"
  >
    <Toast
      v-for="notification in notifications"
      :key="notification.id"
      :notification="notification"
      @close="remove"
    />
  </div>
</template>
