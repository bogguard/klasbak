import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { Layout } from './app/Layout';
import { NotFoundPage } from './app/NotFoundPage';
import { PrivacyPage } from './app/PrivacyPage';
import { RequireAccess } from './app/RequireAccess';
import { RequireStaff } from './app/RequireStaff';
import { SearchPage } from './features/catalog/SearchPage';
import { TitlePage } from './features/catalog/TitlePage';
import { AuthProvider } from './lib/auth';
import './lib/i18n';
import '@fontsource-variable/fraunces';
import '@fontsource-variable/nunito';
import './styles.css';

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false } },
});

// Sign-in and management are loaded on demand: most visitors only use the public catalogue.
const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { index: true, element: <SearchPage /> },
      { path: 'titles/:id', element: <TitlePage /> },
      { path: 'privacy', element: <PrivacyPage /> },
      // Parents download school photos here with the code from their slip (no sign-in).
      {
        path: 'fotos',
        lazy: async () => ({
          Component: (await import('./features/photos/PublicPhotosPage')).PublicPhotosPage,
        }),
      },
      // Parents and pupils look for what their child lost (no sign-in).
      {
        path: 'verloren',
        lazy: async () => ({
          Component: (await import('./features/lost-found/PublicLostFoundPage'))
            .PublicLostFoundPage,
        }),
      },
      {
        path: 'login',
        lazy: async () => ({ Component: (await import('./features/auth/LoginPage')).LoginPage }),
      },
      {
        path: 'manage',
        element: <RequireStaff />,
        children: [
          {
            index: true,
            lazy: async () => ({
              Component: (await import('./features/manage/ManageHomePage')).ManageHomePage,
            }),
          },
          // These check for an administrator themselves.
          {
            path: 'settings',
            lazy: async () => ({
              Component: (await import('./features/circulation/SettingsPage')).SettingsPage,
            }),
          },
          {
            path: 'staff',
            lazy: async () => ({
              Component: (await import('./features/staff/StaffPage')).StaffPage,
            }),
          },
          {
            path: 'readers/import',
            lazy: async () => ({
              Component: (await import('./features/readers/ImportReadersPage')).ImportReadersPage,
            }),
          },
          {
            element: <RequireAccess module="library" level="view" />,
            children: [
              {
                path: 'loans',
                lazy: async () => ({
                  Component: (await import('./features/circulation/LoansPage')).LoansPage,
                }),
              },
              {
                path: 'statistics',
                lazy: async () => ({
                  Component: (await import('./features/statistics/StatisticsPage')).StatisticsPage,
                }),
              },
              {
                path: 'exchanges',
                lazy: async () => ({
                  Component: (await import('./features/exchange/ExchangesPage')).ExchangesPage,
                }),
              },
              {
                path: 'exchanges/:id',
                lazy: async () => ({
                  Component: (await import('./features/exchange/ExchangePage')).ExchangePage,
                }),
              },
              {
                path: 'readers',
                lazy: async () => ({
                  Component: (await import('./features/readers/ReadersPage')).ReadersPage,
                }),
              },
              {
                path: 'readers/:id',
                lazy: async () => ({
                  Component: (await import('./features/readers/ReaderPage')).ReaderPage,
                }),
              },
            ],
          },
          {
            element: <RequireAccess module="library" level="manage" />,
            children: [
              {
                path: 'titles/new',
                lazy: async () => ({
                  Component: (await import('./features/manage/NewTitlePage')).NewTitlePage,
                }),
              },
              {
                path: 'titles/:id',
                lazy: async () => ({
                  Component: (await import('./features/manage/EditTitlePage')).EditTitlePage,
                }),
              },
              {
                path: 'desk',
                lazy: async () => ({
                  Component: (await import('./features/circulation/DeskPage')).DeskPage,
                }),
              },
              {
                path: 'labels',
                lazy: async () => ({
                  Component: (await import('./features/labels/LabelsPage')).LabelsPage,
                }),
              },
              {
                path: 'readers/new',
                lazy: async () => ({
                  Component: (await import('./features/readers/ReaderPage')).ReaderPage,
                }),
              },
            ],
          },
          {
            element: <RequireAccess module="equipment" level="view" />,
            children: [
              {
                path: 'equipment',
                lazy: async () => ({
                  Component: (await import('./features/equipment/EquipmentPage')).EquipmentPage,
                }),
              },
              {
                path: 'equipment/:id',
                lazy: async () => ({
                  Component: (await import('./features/equipment/AssetPage')).AssetPage,
                }),
              },
            ],
          },
          {
            element: <RequireAccess module="equipment" level="manage" />,
            children: [
              {
                path: 'equipment/new',
                lazy: async () => ({
                  Component: (await import('./features/equipment/NewAssetsPage')).NewAssetsPage,
                }),
              },
              {
                path: 'equipment/labels',
                lazy: async () => ({
                  Component: (await import('./features/equipment/AssetLabelsPage')).AssetLabelsPage,
                }),
              },
            ],
          },
          {
            element: <RequireAccess module="photos" level="upload" />,
            children: [
              {
                path: 'photos',
                lazy: async () => ({
                  Component: (await import('./features/photos/PhotoDaysPage')).PhotoDaysPage,
                }),
              },
              {
                path: 'photos/:id',
                lazy: async () => ({
                  Component: (await import('./features/photos/PhotoDayPage')).PhotoDayPage,
                }),
              },
              {
                path: 'photos/:id/upload',
                lazy: async () => ({
                  Component: (await import('./features/photos/UploadPhotosPage')).UploadPhotosPage,
                }),
              },
            ],
          },
          {
            element: <RequireAccess module="lostFound" level="view" />,
            children: [
              {
                path: 'lost-found',
                lazy: async () => ({
                  Component: (await import('./features/lost-found/LostFoundPage')).LostFoundPage,
                }),
              },
              {
                path: 'lost-found/:id',
                lazy: async () => ({
                  Component: (await import('./features/lost-found/FoundItemPage')).FoundItemPage,
                }),
              },
            ],
          },
          {
            element: <RequireAccess module="lostFound" level="manage" />,
            children: [
              {
                path: 'lost-found/new',
                lazy: async () => ({
                  Component: (await import('./features/lost-found/NewFoundItemPage'))
                    .NewFoundItemPage,
                }),
              },
              {
                path: 'lost-found/cleanup',
                lazy: async () => ({
                  Component: (await import('./features/lost-found/CleanUpPage')).CleanUpPage,
                }),
              },
            ],
          },
          {
            element: <RequireAccess module="safety" level="view" />,
            children: [
              {
                path: 'safety',
                lazy: async () => ({
                  Component: (await import('./features/safety/EvacuationsPage')).EvacuationsPage,
                }),
              },
              {
                path: 'safety/prepare',
                lazy: async () => ({
                  Component: (await import('./features/safety/PreparePage')).PreparePage,
                }),
              },
              {
                path: 'safety/guide',
                lazy: async () => ({
                  Component: (await import('./features/safety/GuidePage')).GuidePage,
                }),
              },
              {
                path: 'safety/evacuations/:id',
                lazy: async () => ({
                  Component: (await import('./features/safety/EvacuationPage')).EvacuationPage,
                }),
              },
            ],
          },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  // Teachers check their class at the assembly point with the code on its sheet (no sign-in),
  // also without a connection: without the site's menus, so nothing distracts.
  {
    path: 'evacuatie',
    lazy: async () => ({
      Component: (await import('./features/safety/PublicEvacuationPage')).PublicEvacuationPage,
    }),
  },
  // "Mijn boeken": full screen on a library device, without the site's menus.
  {
    path: 'kiosk',
    element: <RequireStaff nav={false} />,
    children: [
      {
        element: <RequireAccess module="library" level="view" />,
        children: [
          {
            index: true,
            lazy: async () => ({
              Component: (await import('./features/circulation/MyBooksPage')).MyBooksPage,
            }),
          },
        ],
      },
    ],
  },
]);

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
);
