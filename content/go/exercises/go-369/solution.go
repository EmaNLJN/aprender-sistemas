package main

func SumarPapelitos(primero string, segundo string) (int, error) {
    a, err := strconv.Atoi(primero)
    if err != nil {
        return 0, fmt.Errorf("el primero: %w", err)
    }
    b, err := strconv.Atoi(segundo)
    if err != nil {
        return 0, fmt.Errorf("el segundo: %w", err)
    }
    return a + b, nil
}