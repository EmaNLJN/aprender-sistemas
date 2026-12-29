package main

type Tamano int

func (t Tamano) String() string {
    return fmt.Sprintf("%d B", int(t))
}