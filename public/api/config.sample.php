<?php
/**
 * Rubber Hills Kindergarten – CMS server settings (TEMPLATE)
 *
 * On the live server (GoDaddy cPanel → File Manager → public_html/api):
 *   1. Copy this file and name the copy  config.php
 *   2. Replace the setup key below with your own long secret phrase
 *   3. Open https://<your-site>/admin and create the admin account
 *      using that setup key. (It is only needed once.)
 *
 * config.php is NOT stored in git, so the key never ends up on GitHub.
 */
return [
    'ADMIN_SETUP_KEY' => 'change-me-to-a-long-secret-phrase',

    // Developer mode (Ctrl+Shift+D on /admin). Only give this to the developers.
    // Leave empty to switch developer mode off completely.
    'DEV_ACCESS_KEY' => 'change-me-to-a-different-developer-secret',
];
