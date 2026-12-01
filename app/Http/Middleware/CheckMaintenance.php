<?php

namespace App\Http\Middleware;

use App\Models\Setting;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class CheckMaintenance
{
    public function handle(Request $request, Closure $next): Response
    {
        if (!Setting::maintenanceMode()) {
            return $next($request);
        }

        // Halaman login/logout tetap terbuka agar admin bisa masuk.
        if ($request->is('maintenance', 'login', 'logout')) {
            return $next($request);
        }

        $user = $request->user();

        if ($user && $user->isAdmin()) {
            return $next($request);
        }

        if ($user) {
            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return redirect()->route('maintenance');
    }
}
