package main

type Empleado struct {
    Nombre string
    Sueldo int
}

func Aumentar(empleados []Empleado, monto int) {
    for i := range empleados {
        empleados[i].Sueldo = empleados[i].Sueldo + monto
    }
}