package main

type RenglonRoto struct {
    Numero int
    Texto  string
}

func (r RenglonRoto) Error() string {
    return fmt.Sprintf("renglón %d: %q no es un número", r.Numero, r.Texto)
}

func SumarPlanilla(planilla string) (int, error) {
    suma := 0
    for i, renglon := range strings.Split(planilla, "\n") {
        limpio := strings.TrimSpace(renglon)
        if limpio != "" {
            valor, err := strconv.Atoi(limpio)
            if err != nil {
                return 0, RenglonRoto{Numero: i + 1, Texto: limpio}
            }
            suma = suma + valor
        }
    }
    return suma, nil
}