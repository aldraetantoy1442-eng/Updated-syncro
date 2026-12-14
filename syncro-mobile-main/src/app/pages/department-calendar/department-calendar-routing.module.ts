import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { DepartmentCalendarPage } from './department-calendar.page';

const routes: Routes = [{ path: '', component: DepartmentCalendarPage }];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class DepartmentCalendarPageRoutingModule {}
