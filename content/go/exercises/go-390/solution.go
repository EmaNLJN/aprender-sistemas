package main

func Espera(minutos int) time.Duration {
    return time.Duration(minutos) * time.Minute
}

func Aviso(minutos int) string {
    return fmt.Sprintf("sacá el huevo en %v", Espera(minutos))
}