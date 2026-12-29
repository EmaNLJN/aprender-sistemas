package main

func SumarPapelitos(primero string, segundo string) (int, error) {
    a, err := strconv.Atoi(primero)
    if err != nil {
        return 0, err
    }
    b, err := strconv.Atoi(segundo)
    if err != nil {
        return 0, err
    }
    return a + b, nil
}