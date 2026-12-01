<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;

class BackupDatabaseCommand extends Command
{
    protected $signature = 'school:backup-db {--retention=14 : Jumlah hari retensi file backup lokal}';

    protected $description = 'Cadangkan database Portal Sekolah ke storage/app/backups dengan retensi otomatis.';

    public function handle(): int
    {
        $backupDir = storage_path('app/backups');
        File::ensureDirectoryExists($backupDir);

        $timestamp = now()->format('Y-m-d_Hi');
        $connection = config('database.default');
        $driver = config("database.connections.{$connection}.driver");

        if ($driver === 'sqlite') {
            $dbPath = config("database.connections.{$connection}.database");
            if (!$dbPath || $dbPath === ':memory:' || !File::exists($dbPath)) {
                $this->warn('Database SQLite in-memory atau file tidak ditemukan; backup dilewati.');
                return self::SUCCESS;
            }
            $target = "{$backupDir}/backup_portal_sekolah_{$timestamp}.sqlite";
            File::copy($dbPath, $target);
            $this->info("Backup SQLite tersimpan: {$target}");
        } else {
            $host = (string) config("database.connections.{$connection}.host", '127.0.0.1');
            $port = (string) config("database.connections.{$connection}.port", '3306');
            $database = (string) config("database.connections.{$connection}.database");
            $username = (string) config("database.connections.{$connection}.username");
            $password = (string) config("database.connections.{$connection}.password", '');

            $target = "{$backupDir}/backup_portal_sekolah_{$timestamp}.sql";
            $passArg = $password !== '' ? '--password=' . escapeshellarg($password) : '';
            $cmd = sprintf(
                'mysqldump --single-transaction --routines --triggers --host=%s --port=%s --user=%s %s %s > %s 2>&1',
                escapeshellarg($host),
                escapeshellarg($port),
                escapeshellarg($username),
                $passArg,
                escapeshellarg($database),
                escapeshellarg($target)
            );

            exec($cmd, $output, $exitCode);

            if ($exitCode !== 0) {
                // Fallback JSON snapshot jika mysqldump tidak tersedia di PATH
                File::delete($target);
                $fallbackTarget = "{$backupDir}/backup_portal_sekolah_{$timestamp}.json";
                $tables = ['users', 'students', 'classrooms', 'classroom_students', 'attendances', 'student_latenesses', 'violations', 'violation_types', 'attitude_assessments', 'grades', 'settings'];
                $snapshot = [];
                foreach ($tables as $tbl) {
                    if (DB::getSchemaBuilder()->hasTable($tbl)) {
                        $snapshot[$tbl] = DB::table($tbl)->get()->toArray();
                    }
                }
                File::put($fallbackTarget, json_encode($snapshot, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
                $this->info("Backup snapshot JSON tersimpan (fallback): {$fallbackTarget}");
            } else {
                $this->info("Backup MySQL tersimpan: {$target}");
            }
        }

        // Bersihkan backup yang lebih tua dari masa retensi
        $retentionDays = max(1, (int) $this->option('retention'));
        $cutoff = now()->subDays($retentionDays)->getTimestamp();
        foreach (File::files($backupDir) as $file) {
            if ($file->getMTime() < $cutoff) {
                File::delete($file->getPathname());
            }
        }

        return self::SUCCESS;
    }
}
