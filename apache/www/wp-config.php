<?php
/**
 * The base configuration for WordPress
 *
 * The wp-config.php creation script uses this file during the installation.
 * You don't have to use the website, you can copy this file to "wp-config.php"
 * and fill in the values.
 *
 * This file contains the following configurations:
 *
 * * Database settings
 * * Secret keys
 * * Database table prefix
 * * ABSPATH
 *
 * @link https://developer.wordpress.org/advanced-administration/wordpress/wp-config/
 *
 * @package WordPress
 */

// ** Database settings - You can get this info from your web host ** //
/** The name of the database for WordPress */
define( 'DB_NAME', 'appdb' );

/** Database username */
define( 'DB_USER', 'appuser' );

/** Database password */
define( 'DB_PASSWORD', 'secret123' );

/** Database hostname */
define( 'DB_HOST', 'dbserver' );

/** Database charset to use in creating database tables. */
define( 'DB_CHARSET', 'utf8mb4' );

/** The database collate type. Don't change this if in doubt. */
define( 'DB_COLLATE', '' );

/**#@+
 * Authentication unique keys and salts.
 *
 * Change these to different unique phrases! You can generate these using
 * the {@link https://api.wordpress.org/secret-key/1.1/salt/ WordPress.org secret-key service}.
 *
 * You can change these at any point in time to invalidate all existing cookies.
 * This will force all users to have to log in again.
 *
 * @since 2.6.0
 */
define( 'AUTH_KEY',         'e%yR6mKKe8UR^Oxf<_94cQ#iFz,0]~FjKC7@&m6fHTrZmmA8>wDXXTE-lKH|UzSI' );
define( 'SECURE_AUTH_KEY',  'eLgbxWk^XvCmg<A9s:g):8ph>i~{3G0WsKhZrG@b#w8Egs.(%Gyf.3Xv8(.n)RyY' );
define( 'LOGGED_IN_KEY',    '$r!,&Q6i4fYlh>SfK9V_{@f$sj]i~RnU&YcHRL+_t0Pjv;p:i9ZE;~oV2qE@3&3=' );
define( 'NONCE_KEY',        '|#-hht5Hjc%^T>wi,FEDwW5Kt&0J3;6>5GCK-eqWX0ZQERocRIx9`=axc8LtmCXD' );
define( 'AUTH_SALT',        'R[qG-L.P`*1A4:O:! .H(~Fd%K<l[1_|uf4L haI@h?E-YqKSn[Lf/u`LJ rmL-|' );
define( 'SECURE_AUTH_SALT', 'PzU?GYJ9[9#*_$<>IOTEz5@w$p6yj3/tIKg?Khj!-l2&e_LbTU?;zd356s0x j4(' );
define( 'LOGGED_IN_SALT',   '8+ZLTX~D+(9BNXKZSMOOw1x%,%akOw(x%@)4A0{39%qc|{DWsdq^2rhjXuS%(gq6' );
define( 'NONCE_SALT',       '7[B22!!@!qV~bN9F|qJ:Dx?xMphdW*yo+LH+PaaApo?vV@z9Bex(`V^=.(apizm:' );

/**#@-*/

/**
 * WordPress database table prefix.
 *
 * You can have multiple installations in one database if you give each
 * a unique prefix. Only numbers, letters, and underscores please!
 *
 * At the installation time, database tables are created with the specified prefix.
 * Changing this value after WordPress is installed will make your site think
 * it has not been installed.
 *
 * @link https://developer.wordpress.org/advanced-administration/wordpress/wp-config/#table-prefix
 */
$table_prefix = 'wp_';

/**
 * For developers: WordPress debugging mode.
 *
 * Change this to true to enable the display of notices during development.
 * It is strongly recommended that plugin and theme developers use WP_DEBUG
 * in their development environments.
 *
 * For information on other constants that can be used for debugging,
 * visit the documentation.
 *
 * @link https://developer.wordpress.org/advanced-administration/debug/debug-wordpress/
 */
define( 'WP_DEBUG', false );

/* Add any custom values between this line and the "stop editing" line. */



/* That's all, stop editing! Happy publishing. */

/** Absolute path to the WordPress directory. */
if ( ! defined( 'ABSPATH' ) ) {
	define( 'ABSPATH', __DIR__ . '/' );
}

/** Sets up WordPress vars and included files. */
require_once ABSPATH . 'wp-settings.php';
