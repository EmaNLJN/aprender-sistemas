package main

var ErrAgotado = errors.New("agotado")

// Ya está hecha: el error dice qué producto era, y lleva adentro a ErrAgotado.
func Comprar(producto string, stock int) error {
    if stock == 0 {
        return fmt.Errorf("%s: %w", producto, ErrAgotado)
    }
    return nil
}

func Mensaje(err error) string {
    if err == nil {
        return "¡listo!"
    }
    if errors.Is(err, ErrAgotado) {
        return "te avisamos cuando vuelva"
    }
    return "algo falló"
}