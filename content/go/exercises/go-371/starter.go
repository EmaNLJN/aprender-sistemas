package main

var (
    ErrNombre = errors.New("falta el nombre")
    ErrEdad   = errors.New("la edad no puede ser negativa")
    ErrCorreo = errors.New("al correo le falta la arroba")
)

func Revisar(nombre string, edad int, correo string) error {
    if nombre == "" {
        return ErrNombre
    }
    if edad < 0 {
        return ErrEdad
    }
    if !strings.Contains(correo, "@") {
        return ErrCorreo
    }
    return nil
}