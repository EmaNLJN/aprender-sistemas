package main

func Prestar(ejemplares int) (int, error) {
    if ejemplares < 0 {
        return 0, errors.New("la cantidad no puede ser negativa")
    }
    if ejemplares == 0 {
        return 0, errors.New("no quedan ejemplares")
    }
    return ejemplares - 1, nil
}