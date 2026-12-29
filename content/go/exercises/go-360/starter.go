package main

type Empleado struct {
    Nombre string
    Sueldo int
}

func Aumentar(empleados []Empleado, monto int) {
    for i := range empleados {
        empleado := empleados[i]
        empleado.Sueldo = empleado.Sueldo + monto
    }
}