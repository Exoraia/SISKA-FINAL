<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;

class Setting extends Model
{
    protected $fillable = ['group', 'key', 'value', 'type', 'description'];

    private const CACHE_KEY = 'portal_sekolah.settings.all';

    /** @var ?array<string, array{value: ?string, type: ?string}> */
    private static ?array $cache = null;

    protected static function booted(): void
    {
        static::saved(fn () => self::flushCache());
        static::deleted(fn () => self::flushCache());
    }

    public static function flushCache(): void
    {
        self::$cache = null;
        Cache::forget(self::CACHE_KEY);
    }

    /**
     * Muat seluruh baris settings dalam 1 query (di-cache 5 menit).
     *
     * @return array<string, array{value: ?string, type: ?string}>
     */
    private static function loadAll(): array
    {
        if (self::$cache !== null) {
            return self::$cache;
        }

        return self::$cache = Cache::remember(self::CACHE_KEY, 300, function (): array {
            $map = [];
            foreach (static::all(['key', 'value', 'type']) as $row) {
                $map[$row->key] = [
                    'value' => $row->value,
                    'type'  => $row->type,
                ];
            }

            return $map;
        });
    }

    /**
     * Ambil nilai setting berdasarkan key.
     */
    public static function getValue(string $key, mixed $default = null): mixed
    {
        $all = self::loadAll();

        if (!array_key_exists($key, $all)) {
            return $default;
        }

        $setting = $all[$key];

        return match ($setting['type']) {
            'integer' => (int) $setting['value'],
            'float' => (float) $setting['value'],
            'boolean' => filter_var($setting['value'], FILTER_VALIDATE_BOOLEAN),
            'json' => json_decode((string) $setting['value'], true),
            default => $setting['value'],
        };
    }

    /**
     * Set nilai setting berdasarkan key (otomatis buat jika belum ada).
     */
    public static function setValue(string $key, mixed $value): void
    {
        $type = is_array($value) ? 'json' : (is_int($value) ? 'integer' : (is_bool($value) ? 'boolean' : 'string'));
        static::set($key, $value, $type);
    }

    /**
     * Simpan nilai setting; buat barisnya jika belum ada.
     */
    public static function set(string $key, mixed $value, string $type = 'string', ?string $description = null): void
    {
        $group = explode('.', $key)[0];

        if (is_bool($value)) {
            $value = $value ? '1' : '0';
            $type = 'boolean';
        } elseif (is_array($value)) {
            $value = json_encode($value);
            $type = 'json';
        }

        $record = static::updateOrCreate(
            ['key' => $key],
            array_filter([
                'group'       => $group,
                'value'       => (string) ($value ?? ''),
                'type'        => $type,
                'description' => $description,
            ], fn ($v) => $v !== null)
        );

        self::flushCache();
    }

    /**
     * Kata sandi awal untuk akun baru / hasil reset.
     */
    public static function defaultPassword(): string
    {
        $value = (string) static::getValue('security.default_password', '');

        return $value !== '' ? $value : 'immanuel123';
    }

    public static function maintenanceMode(): bool
    {
        return (bool) static::getValue('system.maintenance_mode', false);
    }

    /**
     * Identitas sekolah untuk header, login, footer, dan kop dokumen cetak.
     */
    public static function school(): array
    {
        $logo = (string) static::getValue('general.school_logo', '');

        return [
            'name'     => (string) static::getValue('general.school_name', 'SMAK Immanuel Pontianak'),
            'address'  => (string) static::getValue('general.school_address', ''),
            'phone'    => (string) static::getValue('general.school_phone', ''),
            'email'    => (string) static::getValue('general.school_email', ''),
            'logo_url' => $logo !== '' ? '/storage/' . ltrim($logo, '/') : '/images/fav.ico',
            'has_logo' => $logo !== '',
        ];
    }
}
