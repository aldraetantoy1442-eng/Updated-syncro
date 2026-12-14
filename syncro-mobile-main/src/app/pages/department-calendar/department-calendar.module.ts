import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { DepartmentCalendarPageRoutingModule } from './department-calendar-routing.module';
import { DepartmentCalendarPage } from './department-calendar.page';

@NgModule({
  imports: [CommonModule, IonicModule, DepartmentCalendarPageRoutingModule],
  declarations: [DepartmentCalendarPage]
})
export class DepartmentCalendarPageModule {}
