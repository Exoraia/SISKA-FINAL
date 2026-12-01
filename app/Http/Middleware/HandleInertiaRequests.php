<?php

namespace App\Http\Middleware;

use App\Models\AcademicYear;
use App\Models\Semester;
use App\Models\Setting;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that is loaded on the first page visit.
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determine the current asset version.
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $user = $request->user();

        return [
            ...parent::share($request),
            'auth' => [
                'user' => $user ? array_merge(
                    $user->toArray(),
                    [
                        'role_data'     => $user->getRoleData(),
                        'avatar_url'    => $user->avatar ? asset('storage/' . $user->avatar) : null,
                        'signature_url' => $user->signature ? asset('storage/' . $user->signature) : null,
                    ]
                ) : null,
            ],
            'school' => fn () => Setting::school(),
            'activePeriod' => fn () => [
                'year'     => AcademicYear::active()?->name,
                'semester' => Semester::active()?->name,
            ],
            'features' => fn () => config('features'),
            'flash' => [
                'id'      => fn () => ($request->session()->has('success') || $request->session()->has('error'))
                    ? uniqid('flash_', true)
                    : null,
                'success' => fn () => $request->session()->get('success'),
                'error'   => fn () => $request->session()->get('error'),
            ],
        ];
    }
}
