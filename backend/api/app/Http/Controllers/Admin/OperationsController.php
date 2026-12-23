<?php

namespace App\Http\Controllers\Admin;

use App\Auth\AccountStatus;
use App\Http\ApiCode;
use App\Http\ApiError;
use App\Http\Requests\Admin\ListRunsRequest;
use App\Models\User;
use App\Runs\Record\Instant;
use App\Stats\Accounts\StudentAccessLog;
use App\Stats\Operations\QueueReader;
use App\Stats\Operations\RunMetadataReader;
use Illuminate\Http\JsonResponse;

final class OperationsController
{
    public function runs(ListRunsRequest $request, RunMetadataReader $reader, StudentAccessLog $log): JsonResponse
    {
        $filters = $request->filters();
        if ($filters->userId !== null && ! User::query()->whereKey($filters->userId)->where('status', '<>', AccountStatus::Deleting->value)->exists()) {
            return ApiError::of(ApiCode::NotFound);
        }
        $page = $reader->page($filters);
        if ($filters->userId !== null) {
            $log->viewed($filters->userId, 'runs');
        }

        return response()->json(['data' => $page['data'], 'meta' => ['nextCursor' => $page['nextCursor'], 'retentionDays' => config()->integer('runs.retention.runs_days')]]);
    }

    public function queue(QueueReader $reader): JsonResponse
    {
        $now = Instant::now();

        return response()->json(['data' => $reader->read($now), 'meta' => ['generatedAt' => Instant::iso($now)]]);
    }
}
