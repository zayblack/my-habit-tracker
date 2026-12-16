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
  <div class="fixed bottom-20 right-4 z-50 flex flex-col-reverse gap-3 pointer-events-none max-w-sm w-full">
    <Toast
      v-for="notification in notifications"
      :key="notification.id"
      :notification="notification"
      @close="remove"
      class="pointer-events-auto"
    />
  </div>
</template>