package main

var (
    ErrNombre = errors.New("falta el nombre")
    ErrEdad   = errors.New("la edad no puede ser negativa")
    ErrCorreo = errors.New("al correo le falta la arroba")
)

func Revisar(nombre string, edad int, correo string) error {
    var problemas error
    if nombre == "" {
        problemas = errors.Join(problemas, ErrNombre)
    }
    if edad < 0 {
        problemas = errors.Join(problemas, ErrEdad)
    }
    if !strings.Contains(correo, "@") {
        problemas = errors.Join(problemas, ErrCorreo)
    }
    return problemas
}