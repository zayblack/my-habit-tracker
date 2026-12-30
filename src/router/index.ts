import { createRouter, createWebHistory } from 'vue-router';

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'dashboard',
      component: () => import('../views/Dashboard.vue'),
    },
    {
      path: '/quests',
      name: 'quests',
      component: () => import('../views/Quests.vue'),
    },
    {
      path: '/shadows',
      name: 'shadows',
      component: () => import('../views/Shadows.vue'),
    },
    {
      path: '/profile',
      name: 'profile',
      component: () => import('../views/Profile.vue'),
    },
    {
      path: '/skills',
      name: 'skills',
      component: () => import('../views/Skills.vue'),
    },
    {
      path: '/gates',
      name: 'gates',
      component: () => import('../views/Gates.vue'),
    },
    {
      path: '/analytics',
      name: 'analytics',
      component: () => import('../views/Analytics.vue'),
    },
    {
      path: '/settings',
      name: 'settings',
      component: () => import('../views/Settings.vue'),
    },
    {
      // Unknown paths (including stale deep links) fall back to the dashboard
      path: '/:pathMatch(.*)*',
      redirect: '/',
    },
  ],
});

export default router;