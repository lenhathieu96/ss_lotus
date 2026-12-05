export { default } from '@features/library/pages/library-admin-route';

// Management reads the request cookie for the sign-in and library-admin check; never prerender it.
export const dynamic = 'force-dynamic';
