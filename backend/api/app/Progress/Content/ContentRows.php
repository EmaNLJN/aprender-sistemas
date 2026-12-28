<?php

namespace App\Progress\Content;

use Illuminate\Support\Facades\DB;
use stdClass;

final class ContentRows
{
    private const IDS_PER_QUERY = 10000;

    /**
     * @param  list<string>  $ids
     * @param  list<string>  $columns
     * @return list<stdClass>
     */
    public function rows(string $table, string $keyColumn, array $ids, array $columns, ?string $notNullColumn = null): array
    {
        $rows = [];
        foreach (array_chunk(array_values(array_unique($ids)), self::IDS_PER_QUERY) as $chunk) {
            $query = DB::table($table)->whereIn($keyColumn, $chunk);
            if ($notNullColumn !== null) {
                $query->whereNotNull($notNullColumn);
            }
            foreach ($query->get($columns) as $row) {
                $rows[] = $row;
            }
        }

        return $rows;
    }

    /**
     * @param  list<string>  $ids
     * @return array<string, int>
     */
    public function activeHints(array $ids): array
    {
        $counts = [];
        foreach (array_chunk(array_values(array_unique($ids)), self::IDS_PER_QUERY) as $chunk) {
            $rows = DB::table('exercise_hints')->whereIn('exercise_id', $chunk)->where('status', 'active')
                ->selectRaw('exercise_id, COUNT(*) AS total')->groupBy('exercise_id')->get();
            foreach ($rows as $row) {
                $counts[(string) $row->exercise_id] = (int) $row->total;
            }
        }

        return $counts;
    }

    /**
     * @param  list<string>  $ids
     * @return array<string, int>
     */
    public function optionCounts(string $table, string $column, array $ids): array
    {
        $counts = [];
        foreach ($this->rows($table, 'id', $ids, ['id', $column]) as $row) {
            $counts[(string) $row->id] = $this->optionCount((string) $row->{$column});
        }

        return $counts;
    }

    public function optionCount(string $json): int
    {
        $decoded = json_decode($json, true);
        $options = is_array($decoded) ? ($decoded['options'] ?? null) : null;

        return is_array($options) ? count($options) : 0;
    }
}
