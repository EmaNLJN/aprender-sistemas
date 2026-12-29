package main

type RenglonRoto struct {
    Numero int
    Texto  string
}

func (r RenglonRoto) Error() string {
    return ""
}

func SumarPlanilla(planilla string) (int, error) {
    suma := 0
    for _, renglon := range strings.Split(planilla, "\n") {
        limpio := strings.TrimSpace(renglon)
        if limpio != "" {
            valor, err := strconv.Atoi(limpio)
            if err == nil {
                suma = suma + valor
            }
        }
    }
    return suma, nil
}